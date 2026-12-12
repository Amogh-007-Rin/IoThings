import type {
    AlertRecord,
    ClusterMember,
    EventAnalytics,
    HourlyPoint,
    RoomAnalytics,
    SensorAnalytics,
    StatusAnalytics,
    SummaryPoint,
    TelemetryRecord,
} from "@/features/dashboard/hooks/useIoThings";

export type MongoDoc = Record<string, unknown>;

export interface MongoDatasets {
    telemetry: TelemetryRecord[];
    alerts: AlertRecord[];
    sensors: SensorAnalytics[];
    rooms: RoomAnalytics[];
    events: EventAnalytics[];
    hourly: HourlyPoint[];
    cluster: ClusterMember[];
    summary: SummaryPoint[];
    status: StatusAnalytics[];
}

export interface MongoExecutionResult {
    ok: boolean;
    result: unknown;
    logs: string[];
    durationMs: number;
    collectionsMutated: boolean;
    error?: string;
}

const CURSOR_BRAND = Symbol("MongoCursor");

function cloneValue<T>(value: T): T {
    if (value == null || typeof value !== "object") return value;
    if (value instanceof Date) return new Date(value.getTime()) as T;
    if (value instanceof RegExp) return new RegExp(value.source, value.flags) as T;
    if (typeof structuredClone === "function") {
        try {
            return structuredClone(value);
        } catch {
            // Fall back to JSON cloning when non-clonable objects appear.
        }
    }
    return JSON.parse(JSON.stringify(value)) as T;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value) &&
        !(value instanceof Date) &&
        !(value instanceof RegExp)
    );
}

function generateObjectId(): string {
    const hex = "0123456789abcdef";
    let out = Math.floor(Date.now() / 1000)
        .toString(16)
        .padStart(8, "0");
    while (out.length < 24) {
        out += hex[Math.floor(Math.random() * 16)];
    }
    return out;
}

function normalizeComparable(value: unknown): unknown {
    if (value instanceof Date) return value.getTime();
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
        const parsed = Date.parse(value);
        if (!Number.isNaN(parsed)) return parsed;
    }
    return value;
}

function deepEqual(a: unknown, b: unknown): boolean {
    if (Object.is(a, b)) return true;
    if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
    if (a == null || b == null) return false;
    if (typeof a !== typeof b) return false;
    if (Array.isArray(a) && Array.isArray(b)) {
        return a.length === b.length && a.every((item, idx) => deepEqual(item, b[idx]));
    }
    if (isPlainObject(a) && isPlainObject(b)) {
        const keysA = Object.keys(a);
        const keysB = Object.keys(b);
        if (keysA.length !== keysB.length) return false;
        return keysA.every((key) => deepEqual(a[key], b[key]));
    }
    return false;
}

function compareValues(a: unknown, b: unknown): number {
    if (deepEqual(a, b)) return 0;
    if (a == null && b == null) return 0;
    if (a == null) return -1;
    if (b == null) return 1;

    const na = normalizeComparable(a);
    const nb = normalizeComparable(b);
    if (typeof na === "number" && typeof nb === "number") {
        return na < nb ? -1 : na > nb ? 1 : 0;
    }
    if (typeof na === "string" && typeof nb === "string") {
        return na.localeCompare(nb);
    }
    if (typeof na === "boolean" && typeof nb === "boolean") {
        return Number(na) - Number(nb);
    }
    const sa = JSON.stringify(na) ?? String(na);
    const sb = JSON.stringify(nb) ?? String(nb);
    return sa < sb ? -1 : sa > sb ? 1 : 0;
}

function getPathValues(obj: unknown, path: string): unknown[] {
    if (!path) return [obj];
    const parts = path.split(".");
    let current: unknown[] = [obj];

    for (const part of parts) {
        const next: unknown[] = [];
        for (const item of current) {
            if (Array.isArray(item)) {
                if (/^\d+$/.test(part)) {
                    const idx = Number(part);
                    if (idx < item.length) next.push(item[idx]);
                } else {
                    for (const element of item) {
                        if (isPlainObject(element) && part in element) {
                            next.push(element[part]);
                        }
                    }
                }
            } else if (isPlainObject(item) && part in item) {
                next.push(item[part]);
            }
        }
        current = next;
        if (current.length === 0) break;
    }
    return current;
}

function getSinglePathValue(obj: unknown, path: string): unknown {
    if (!path) return obj;
    const parts = path.split(".");
    let current: unknown = obj;
    for (const part of parts) {
        if (Array.isArray(current) && /^\d+$/.test(part)) {
            current = current[Number(part)];
        } else if (isPlainObject(current) && part in current) {
            current = current[part];
        } else {
            return undefined;
        }
    }
    return current;
}

function setPathValue(obj: MongoDoc, path: string, value: unknown) {
    const parts = path.split(".");
    let current: MongoDoc = obj;
    for (let i = 0; i < parts.length - 1; i++) {
        const part = parts[i];
        if (!isPlainObject(current[part])) {
            current[part] = {};
        }
        current = current[part] as MongoDoc;
    }
    current[parts[parts.length - 1]] = cloneValue(value);
}

function deletePathValue(obj: MongoDoc, path: string) {
    const parts = path.split(".");
    let current: MongoDoc = obj;
    for (let i = 0; i < parts.length - 1; i++) {
        const part = parts[i];
        if (!isPlainObject(current[part])) return;
        current = current[part] as MongoDoc;
    }
    delete current[parts[parts.length - 1]];
}

function getBsonType(value: unknown): string {
    if (value === null) return "null";
    if (value === undefined) return "undefined";
    if (Array.isArray(value)) return "array";
    if (value instanceof Date) return "date";
    if (value instanceof RegExp) return "regex";
    if (typeof value === "number") return Number.isInteger(value) ? "int" : "double";
    if (typeof value === "boolean") return "bool";
    if (typeof value === "string") return "string";
    if (typeof value === "object") return "object";
    return typeof value;
}

function matchCondition(candidate: unknown, condition: unknown, fullDoc: MongoDoc): boolean {
    if (condition instanceof RegExp) {
        return typeof candidate === "string" && condition.test(candidate);
    }

    if (isPlainObject(condition)) {
        const keys = Object.keys(condition);
        const hasOperator = keys.some((key) => key.startsWith("$"));
        if (hasOperator) {
            for (const op of keys) {
                const operand = condition[op];
                switch (op) {
                    case "$eq":
                        if (!deepEqual(candidate, operand)) return false;
                        break;
                    case "$ne":
                        if (deepEqual(candidate, operand)) return false;
                        break;
                    case "$gt":
                        if (candidate == null || compareValues(candidate, operand) <= 0)
                            return false;
                        break;
                    case "$gte":
                        if (candidate == null || compareValues(candidate, operand) < 0)
                            return false;
                        break;
                    case "$lt":
                        if (candidate == null || compareValues(candidate, operand) >= 0)
                            return false;
                        break;
                    case "$lte":
                        if (candidate == null || compareValues(candidate, operand) > 0)
                            return false;
                        break;
                    case "$in": {
                        if (!Array.isArray(operand)) return false;
                        const matched = operand.some((item) =>
                            item instanceof RegExp
                                ? typeof candidate === "string" && item.test(candidate)
                                : deepEqual(candidate, item),
                        );
                        if (!matched) return false;
                        break;
                    }
                    case "$nin": {
                        if (!Array.isArray(operand)) return false;
                        const matched = operand.some((item) =>
                            item instanceof RegExp
                                ? typeof candidate === "string" && item.test(candidate)
                                : deepEqual(candidate, item),
                        );
                        if (matched) return false;
                        break;
                    }
                    case "$exists": {
                        const exists = candidate !== undefined;
                        if (Boolean(operand) !== exists) return false;
                        break;
                    }
                    case "$regex": {
                        const flags =
                            typeof condition.$options === "string" ? condition.$options : "";
                        const rx =
                            operand instanceof RegExp
                                ? operand
                                : new RegExp(String(operand), flags);
                        if (typeof candidate !== "string" || !rx.test(candidate)) return false;
                        break;
                    }
                    case "$options":
                        break;
                    case "$not":
                        if (matchCondition(candidate, operand, fullDoc)) return false;
                        break;
                    case "$size":
                        if (!Array.isArray(candidate) || candidate.length !== Number(operand)) {
                            return false;
                        }
                        break;
                    case "$all":
                        if (
                            !Array.isArray(candidate) ||
                            !Array.isArray(operand) ||
                            !operand.every((req) => candidate.some((item) => deepEqual(item, req)))
                        ) {
                            return false;
                        }
                        break;
                    case "$elemMatch":
                        if (!Array.isArray(candidate) || !isPlainObject(operand)) return false;
                        if (
                            !candidate.some((el) =>
                                isPlainObject(el)
                                    ? matchesFilter(el, operand)
                                    : matchCondition(el, operand, fullDoc),
                            )
                        ) {
                            return false;
                        }
                        break;
                    case "$type": {
                        const actual = getBsonType(candidate);
                        const expected = Array.isArray(operand) ? operand : [operand];
                        const ok = expected.some(
                            (t) =>
                                t === actual ||
                                (t === "number" && (actual === "int" || actual === "double")),
                        );
                        if (!ok) return false;
                        break;
                    }
                    case "$mod": {
                        if (!Array.isArray(operand) || typeof candidate !== "number") return false;
                        const [divisor, remainder] = operand as [number, number];
                        if (candidate % divisor !== remainder) return false;
                        break;
                    }
                    default:
                        break;
                }
            }
            return true;
        }
    }

    return deepEqual(candidate, condition);
}

function matchesFilter(doc: MongoDoc, filter?: MongoDoc, vars?: Record<string, unknown>): boolean {
    if (!filter || Object.keys(filter).length === 0) return true;

    for (const [key, value] of Object.entries(filter)) {
        if (key === "$and") {
            if (!Array.isArray(value)) return false;
            if (!value.every((sub) => isPlainObject(sub) && matchesFilter(doc, sub, vars))) {
                return false;
            }
            continue;
        }
        if (key === "$or") {
            if (!Array.isArray(value)) return false;
            if (!value.some((sub) => isPlainObject(sub) && matchesFilter(doc, sub, vars))) {
                return false;
            }
            continue;
        }
        if (key === "$nor") {
            if (!Array.isArray(value)) return false;
            if (value.some((sub) => isPlainObject(sub) && matchesFilter(doc, sub, vars))) {
                return false;
            }
            continue;
        }
        if (key === "$expr") {
            if (!evalExpr(doc, value, vars)) return false;
            continue;
        }

        const candidates = getPathValues(doc, key);
        if (candidates.length === 0) {
            if (!matchCondition(undefined, value, doc)) return false;
        } else {
            const matched = candidates.some((candidate) => {
                if (Array.isArray(candidate) && !(isPlainObject(value) && "$size" in value)) {
                    if (matchCondition(candidate, value, doc)) return true;
                    return candidate.some((el) => matchCondition(el, value, doc));
                }
                return matchCondition(candidate, value, doc);
            });
            if (!matched) return false;
        }
    }

    return true;
}

function evalExpr(doc: MongoDoc, expr: unknown, vars: Record<string, unknown> = {}): unknown {
    if (expr === null || expr === undefined) return expr;
    if (typeof expr === "string") {
        if (expr === "$$ROOT") return doc;
        if (expr.startsWith("$$")) {
            const varPath = expr.slice(2);
            const [rootVar, ...rest] = varPath.split(".");
            const base = vars[rootVar];
            return rest.length ? getSinglePathValue(base, rest.join(".")) : base;
        }
        if (expr.startsWith("$")) {
            return getSinglePathValue(doc, expr.slice(1));
        }
        return expr;
    }

    if (Array.isArray(expr)) {
        return expr.map((item) => evalExpr(doc, item, vars));
    }

    if (!isPlainObject(expr)) return expr;

    const keys = Object.keys(expr);
    if (keys.length === 1 && keys[0].startsWith("$")) {
        const op = keys[0];
        const arg = expr[op];
        const evalList = () =>
            Array.isArray(arg) ? arg.map((item) => evalExpr(doc, item, vars)) : [];

        switch (op) {
            case "$literal":
                return arg;
            case "$eq": {
                const [a, b] = evalList();
                return deepEqual(a, b);
            }
            case "$ne": {
                const [a, b] = evalList();
                return !deepEqual(a, b);
            }
            case "$gt": {
                const [a, b] = evalList();
                return compareValues(a, b) > 0;
            }
            case "$gte": {
                const [a, b] = evalList();
                return compareValues(a, b) >= 0;
            }
            case "$lt": {
                const [a, b] = evalList();
                return compareValues(a, b) < 0;
            }
            case "$lte": {
                const [a, b] = evalList();
                return compareValues(a, b) <= 0;
            }
            case "$cmp": {
                const [a, b] = evalList();
                return compareValues(a, b);
            }
            case "$and":
                return evalList().every(Boolean);
            case "$or":
                return evalList().some(Boolean);
            case "$not": {
                const list = Array.isArray(arg) ? evalList() : [evalExpr(doc, arg, vars)];
                return !list[0];
            }
            case "$cond": {
                if (Array.isArray(arg)) {
                    const [cond, thenExpr, elseExpr] = arg;
                    return evalExpr(doc, cond, vars)
                        ? evalExpr(doc, thenExpr, vars)
                        : evalExpr(doc, elseExpr, vars);
                }
                if (isPlainObject(arg)) {
                    return evalExpr(doc, arg.if, vars)
                        ? evalExpr(doc, arg.then, vars)
                        : evalExpr(doc, arg.else, vars);
                }
                return null;
            }
            case "$ifNull": {
                const [val, fallback] = evalList();
                return val === undefined || val === null ? fallback : val;
            }
            case "$add":
                return evalList().reduce<number>((sum, item) => sum + Number(item ?? 0), 0);
            case "$subtract": {
                const [a, b] = evalList();
                return Number(a ?? 0) - Number(b ?? 0);
            }
            case "$multiply":
                return evalList().reduce<number>((prod, item) => prod * Number(item ?? 0), 1);
            case "$divide": {
                const [a, b] = evalList();
                const denom = Number(b ?? 0);
                return denom === 0 ? null : Number(a ?? 0) / denom;
            }
            case "$round": {
                const [val, place = 0] = Array.isArray(arg)
                    ? evalList()
                    : [evalExpr(doc, arg, vars), 0];
                if (typeof val !== "number") return null;
                const factor = 10 ** Number(place ?? 0);
                return Math.round(val * factor) / factor;
            }
            case "$abs":
                return Math.abs(Number(evalExpr(doc, arg, vars) ?? 0));
            case "$ceil":
                return Math.ceil(Number(evalExpr(doc, arg, vars) ?? 0));
            case "$floor":
                return Math.floor(Number(evalExpr(doc, arg, vars) ?? 0));
            case "$concat":
                return evalList()
                    .map((item) => (item == null ? "" : String(item)))
                    .join("");
            case "$toUpper":
                return String(evalExpr(doc, arg, vars) ?? "").toUpperCase();
            case "$toLower":
                return String(evalExpr(doc, arg, vars) ?? "").toLowerCase();
            case "$substr":
            case "$substrCP": {
                const [str, start, len] = evalList();
                return String(str ?? "").slice(
                    Number(start ?? 0),
                    Number(start ?? 0) + Number(len ?? 0),
                );
            }
            case "$split": {
                const [str, sep] = evalList();
                return String(str ?? "").split(String(sep ?? ""));
            }
            case "$size": {
                const val = evalExpr(doc, arg, vars);
                return Array.isArray(val) ? val.length : 0;
            }
            case "$arrayElemAt": {
                const [arr, idx] = evalList();
                if (!Array.isArray(arr)) return null;
                const i = Number(idx);
                return i < 0 ? arr[arr.length + i] : arr[i];
            }
            case "$first": {
                const arr = evalExpr(doc, arg, vars);
                return Array.isArray(arr) ? arr[0] : null;
            }
            case "$last": {
                const arr = evalExpr(doc, arg, vars);
                return Array.isArray(arr) ? arr[arr.length - 1] : null;
            }
            case "$in": {
                const [needle, haystack] = evalList();
                return Array.isArray(haystack)
                    ? haystack.some((item) => deepEqual(item, needle))
                    : false;
            }
            case "$filter": {
                if (!isPlainObject(arg)) return [];
                const input = evalExpr(doc, arg.input, vars);
                if (!Array.isArray(input)) return [];
                const alias = typeof arg.as === "string" ? arg.as : "this";
                return input.filter((el) =>
                    Boolean(evalExpr(doc, arg.cond, { ...vars, [alias]: el })),
                );
            }
            case "$map": {
                if (!isPlainObject(arg)) return [];
                const input = evalExpr(doc, arg.input, vars);
                if (!Array.isArray(input)) return [];
                const alias = typeof arg.as === "string" ? arg.as : "this";
                return input.map((el) => evalExpr(doc, arg.in, { ...vars, [alias]: el }));
            }
            case "$toString": {
                const val = evalExpr(doc, arg, vars);
                return val == null ? null : String(val);
            }
            case "$toInt":
                return parseInt(String(evalExpr(doc, arg, vars) ?? 0), 10);
            case "$toDouble":
                return Number(evalExpr(doc, arg, vars) ?? 0);
            case "$type":
                return getBsonType(evalExpr(doc, arg, vars));
            default:
                return null;
        }
    }

    const out: MongoDoc = {};
    for (const [k, v] of Object.entries(expr)) {
        out[k] = evalExpr(doc, v, vars);
    }
    return out;
}

function applyProjection(
    doc: MongoDoc,
    projection?: MongoDoc,
    vars?: Record<string, unknown>,
): MongoDoc {
    if (!projection || Object.keys(projection).length === 0) return cloneValue(doc);

    const entries = Object.entries(projection);
    const nonIdEntries = entries.filter(([k]) => k !== "_id");
    const isExclusionOnly = nonIdEntries.every(([, v]) => v === 0 || v === false);

    if (isExclusionOnly) {
        const result = cloneValue(doc);
        for (const [key, val] of entries) {
            if (val === 0 || val === false) {
                deletePathValue(result, key);
            }
        }
        return result;
    }

    const result: MongoDoc = {};
    const includeId = projection._id !== 0 && projection._id !== false;
    if (includeId && "_id" in doc) {
        result._id = cloneValue(doc._id);
    }

    for (const [key, val] of nonIdEntries) {
        if (val === 1 || val === true) {
            const found = getSinglePathValue(doc, key);
            if (found !== undefined) {
                setPathValue(result, key, found);
            }
        } else if (val !== 0 && val !== false) {
            setPathValue(result, key, evalExpr(doc, val, vars));
        }
    }
    return result;
}

function sortDocs(docs: MongoDoc[], sortSpec: Record<string, number>): MongoDoc[] {
    const entries = Object.entries(sortSpec);
    return [...docs].sort((a, b) => {
        for (const [field, dir] of entries) {
            const cmp = compareValues(getSinglePathValue(a, field), getSinglePathValue(b, field));
            if (cmp !== 0) return dir < 0 ? -cmp : cmp;
        }
        return 0;
    });
}

function applyGroup(docs: MongoDoc[], groupSpec: MongoDoc): MongoDoc[] {
    const idExpr = groupSpec._id;
    const buckets = new Map<string, { idValue: unknown; docs: MongoDoc[] }>();

    for (const doc of docs) {
        const idValue = idExpr === null ? null : evalExpr(doc, idExpr);
        const key = JSON.stringify(idValue) ?? "null";
        const bucket = buckets.get(key);
        if (bucket) {
            bucket.docs.push(doc);
        } else {
            buckets.set(key, { idValue, docs: [doc] });
        }
    }

    const results: MongoDoc[] = [];
    for (const { idValue, docs: groupDocs } of buckets.values()) {
        const out: MongoDoc = { _id: cloneValue(idValue) };
        for (const [field, accSpec] of Object.entries(groupSpec)) {
            if (field === "_id") continue;
            if (!isPlainObject(accSpec)) continue;
            const [accOp, accExpr] = Object.entries(accSpec)[0] ?? [];
            switch (accOp) {
                case "$sum":
                    out[field] = groupDocs.reduce(
                        (sum, d) => sum + Number(evalExpr(d, accExpr) ?? 0),
                        0,
                    );
                    break;
                case "$count":
                    out[field] = groupDocs.length;
                    break;
                case "$avg": {
                    const nums = groupDocs
                        .map((d) => evalExpr(d, accExpr))
                        .filter((v): v is number => typeof v === "number" && !Number.isNaN(v));
                    out[field] = nums.length
                        ? nums.reduce((sum, n) => sum + n, 0) / nums.length
                        : null;
                    break;
                }
                case "$min": {
                    const vals = groupDocs
                        .map((d) => evalExpr(d, accExpr))
                        .filter((v) => v != null);
                    out[field] = vals.length
                        ? vals.reduce((best, v) => (compareValues(v, best) < 0 ? v : best))
                        : null;
                    break;
                }
                case "$max": {
                    const vals = groupDocs
                        .map((d) => evalExpr(d, accExpr))
                        .filter((v) => v != null);
                    out[field] = vals.length
                        ? vals.reduce((best, v) => (compareValues(v, best) > 0 ? v : best))
                        : null;
                    break;
                }
                case "$first":
                    out[field] = groupDocs.length
                        ? cloneValue(evalExpr(groupDocs[0], accExpr))
                        : null;
                    break;
                case "$last":
                    out[field] = groupDocs.length
                        ? cloneValue(evalExpr(groupDocs[groupDocs.length - 1], accExpr))
                        : null;
                    break;
                case "$push":
                    out[field] = groupDocs.map((d) => cloneValue(evalExpr(d, accExpr)));
                    break;
                case "$addToSet": {
                    const unique: unknown[] = [];
                    for (const d of groupDocs) {
                        const val = cloneValue(evalExpr(d, accExpr));
                        if (!unique.some((existing) => deepEqual(existing, val))) {
                            unique.push(val);
                        }
                    }
                    out[field] = unique;
                    break;
                }
                default:
                    out[field] = null;
            }
        }
        results.push(out);
    }

    return results;
}

function applyUpdateOperators(target: MongoDoc, update: MongoDoc): MongoDoc {
    const keys = Object.keys(update);
    const usesOperators = keys.some((k) => k.startsWith("$"));
    if (!usesOperators) {
        const replacement = cloneValue(update);
        if (!("_id" in replacement) && "_id" in target) {
            replacement._id = target._id;
        }
        return replacement;
    }

    const next = cloneValue(target);
    for (const [op, payload] of Object.entries(update)) {
        if (!isPlainObject(payload)) continue;
        switch (op) {
            case "$set":
                for (const [path, value] of Object.entries(payload)) {
                    setPathValue(next, path, value);
                }
                break;
            case "$unset":
                for (const path of Object.keys(payload)) {
                    deletePathValue(next, path);
                }
                break;
            case "$inc":
                for (const [path, delta] of Object.entries(payload)) {
                    const prev = Number(getSinglePathValue(next, path) ?? 0);
                    setPathValue(next, path, prev + Number(delta ?? 0));
                }
                break;
            case "$mul":
                for (const [path, factor] of Object.entries(payload)) {
                    const prev = Number(getSinglePathValue(next, path) ?? 0);
                    setPathValue(next, path, prev * Number(factor ?? 1));
                }
                break;
            case "$push":
                for (const [path, value] of Object.entries(payload)) {
                    const curr = getSinglePathValue(next, path);
                    const arr = Array.isArray(curr) ? [...curr] : [];
                    if (isPlainObject(value) && Array.isArray(value.$each)) {
                        arr.push(...cloneValue(value.$each));
                    } else {
                        arr.push(cloneValue(value));
                    }
                    setPathValue(next, path, arr);
                }
                break;
            case "$addToSet":
                for (const [path, value] of Object.entries(payload)) {
                    const curr = getSinglePathValue(next, path);
                    const arr = Array.isArray(curr) ? [...curr] : [];
                    const toAdd =
                        isPlainObject(value) && Array.isArray(value.$each) ? value.$each : [value];
                    for (const item of toAdd) {
                        if (!arr.some((existing) => deepEqual(existing, item))) {
                            arr.push(cloneValue(item));
                        }
                    }
                    setPathValue(next, path, arr);
                }
                break;
            case "$pull":
                for (const [path, cond] of Object.entries(payload)) {
                    const curr = getSinglePathValue(next, path);
                    if (Array.isArray(curr)) {
                        setPathValue(
                            next,
                            path,
                            curr.filter((item) => !matchCondition(item, cond, next)),
                        );
                    }
                }
                break;
            case "$currentDate":
                for (const path of Object.keys(payload)) {
                    setPathValue(next, path, new Date().toISOString());
                }
                break;
            default:
                break;
        }
    }
    return next;
}

class MongoCursor {
    readonly [CURSOR_BRAND] = true;
    private source: MongoDoc[];
    private projection?: MongoDoc;
    private sortSpec?: Record<string, number>;
    private skipCount = 0;
    private limitCount = Infinity;

    constructor(docs: MongoDoc[], projection?: MongoDoc) {
        this.source = docs;
        this.projection = projection;
    }

    sort(spec: Record<string, number>) {
        this.sortSpec = spec;
        return this;
    }

    skip(count: number) {
        this.skipCount = Math.max(0, count);
        return this;
    }

    limit(count: number) {
        this.limitCount = Math.max(0, count);
        return this;
    }

    project(spec: MongoDoc) {
        this.projection = spec;
        return this;
    }

    projectionSpec(spec: MongoDoc) {
        return this.project(spec);
    }

    count() {
        return this.source.length;
    }

    size() {
        return this.toArray().length;
    }

    toArray(): MongoDoc[] {
        let docs = this.sortSpec ? sortDocs(this.source, this.sortSpec) : [...this.source];
        if (this.skipCount > 0) docs = docs.slice(this.skipCount);
        if (Number.isFinite(this.limitCount)) docs = docs.slice(0, this.limitCount);
        return docs.map((doc) => applyProjection(doc, this.projection));
    }

    map<R>(fn: (doc: MongoDoc, index: number) => R): R[] {
        return this.toArray().map(fn);
    }

    forEach(fn: (doc: MongoDoc, index: number) => void) {
        this.toArray().forEach(fn);
    }
}

export class MongoCollection {
    private docs: MongoDoc[];
    private indexes: Array<{ key: Record<string, number>; name: string }> = [
        { key: { _id: 1 }, name: "_id_" },
    ];
    private readonly name: string;
    private readonly resolveCollection: (name: string) => MongoCollection | undefined;
    private readonly onMutate: () => void;

    constructor(
        name: string,
        docs: MongoDoc[],
        resolveCollection: (name: string) => MongoCollection | undefined,
        onMutate: () => void,
    ) {
        this.name = name;
        this.docs = docs;
        this.resolveCollection = resolveCollection;
        this.onMutate = onMutate;
    }

    getDocsSnapshot(): MongoDoc[] {
        return this.docs;
    }

    find(filter?: MongoDoc, projection?: MongoDoc) {
        const matched = this.docs.filter((doc) => matchesFilter(doc, filter));
        return new MongoCursor(matched, projection);
    }

    findOne(filter?: MongoDoc, projection?: MongoDoc): MongoDoc | null {
        const found = this.docs.find((doc) => matchesFilter(doc, filter));
        return found ? applyProjection(found, projection) : null;
    }

    countDocuments(filter?: MongoDoc): number {
        if (!filter || Object.keys(filter).length === 0) return this.docs.length;
        return this.docs.filter((doc) => matchesFilter(doc, filter)).length;
    }

    estimatedDocumentCount(): number {
        return this.docs.length;
    }

    distinct(field: string, filter?: MongoDoc): unknown[] {
        const matched = this.docs.filter((doc) => matchesFilter(doc, filter));
        const values: unknown[] = [];
        for (const doc of matched) {
            for (const candidate of getPathValues(doc, field)) {
                const items = Array.isArray(candidate) ? candidate : [candidate];
                for (const item of items) {
                    if (!values.some((existing) => deepEqual(existing, item))) {
                        values.push(cloneValue(item));
                    }
                }
            }
        }
        return values;
    }

    insertOne(doc: MongoDoc) {
        const inserted = cloneValue(doc);
        if (!("_id" in inserted)) inserted._id = generateObjectId();
        this.docs.unshift(inserted);
        this.onMutate();
        return { acknowledged: true, insertedId: inserted._id };
    }

    insertMany(docs: MongoDoc[]) {
        const insertedIds: Record<number, unknown> = {};
        const items = docs.map((doc, idx) => {
            const copy = cloneValue(doc);
            if (!("_id" in copy)) copy._id = generateObjectId();
            insertedIds[idx] = copy._id;
            return copy;
        });
        this.docs.unshift(...items);
        this.onMutate();
        return { acknowledged: true, insertedCount: items.length, insertedIds };
    }

    updateOne(filter: MongoDoc, update: MongoDoc, options?: { upsert?: boolean }) {
        const idx = this.docs.findIndex((doc) => matchesFilter(doc, filter));
        if (idx === -1) {
            if (options?.upsert) {
                const base = cloneValue(filter);
                const created = applyUpdateOperators(base, update);
                if (!("_id" in created)) created._id = generateObjectId();
                this.docs.unshift(created);
                this.onMutate();
                return {
                    acknowledged: true,
                    matchedCount: 0,
                    modifiedCount: 0,
                    upsertedCount: 1,
                    upsertedId: created._id,
                };
            }
            return { acknowledged: true, matchedCount: 0, modifiedCount: 0 };
        }
        this.docs[idx] = applyUpdateOperators(this.docs[idx], update);
        this.onMutate();
        return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
    }

    updateMany(filter: MongoDoc, update: MongoDoc) {
        let modifiedCount = 0;
        this.docs = this.docs.map((doc) => {
            if (!matchesFilter(doc, filter)) return doc;
            modifiedCount += 1;
            return applyUpdateOperators(doc, update);
        });
        if (modifiedCount > 0) this.onMutate();
        return { acknowledged: true, matchedCount: modifiedCount, modifiedCount };
    }

    replaceOne(filter: MongoDoc, replacement: MongoDoc, options?: { upsert?: boolean }) {
        return this.updateOne(filter, replacement, options);
    }

    findOneAndUpdate(
        filter: MongoDoc,
        update: MongoDoc,
        options?: { returnDocument?: "before" | "after"; returnNewDocument?: boolean },
    ): MongoDoc | null {
        const idx = this.docs.findIndex((doc) => matchesFilter(doc, filter));
        if (idx === -1) return null;
        const before = cloneValue(this.docs[idx]);
        const after = applyUpdateOperators(before, update);
        this.docs[idx] = after;
        this.onMutate();
        return options?.returnDocument === "after" || options?.returnNewDocument
            ? cloneValue(after)
            : before;
    }

    deleteOne(filter: MongoDoc) {
        const idx = this.docs.findIndex((doc) => matchesFilter(doc, filter));
        if (idx === -1) return { acknowledged: true, deletedCount: 0 };
        this.docs.splice(idx, 1);
        this.onMutate();
        return { acknowledged: true, deletedCount: 1 };
    }

    deleteMany(filter: MongoDoc) {
        const before = this.docs.length;
        this.docs = this.docs.filter((doc) => !matchesFilter(doc, filter));
        const deletedCount = before - this.docs.length;
        if (deletedCount > 0) this.onMutate();
        return { acknowledged: true, deletedCount };
    }

    createIndex(key: Record<string, number>, options?: { name?: string }) {
        const name =
            options?.name ??
            Object.entries(key)
                .map(([k, v]) => `${k}_${v}`)
                .join("_");
        if (!this.indexes.some((idx) => idx.name === name)) {
            this.indexes.push({ key, name });
        }
        return name;
    }

    getIndexes() {
        return [...this.indexes];
    }

    dropIndex(name: string) {
        const before = this.indexes.length;
        this.indexes = this.indexes.filter((idx) => idx.name !== name);
        return { ok: 1, nIndexesWas: before };
    }

    stats() {
        const bytes = new Blob([JSON.stringify(this.docs)]).size;
        return {
            ns: `iothings_bham_01.${this.name}`,
            count: this.docs.length,
            size: bytes,
            avgObjSize: this.docs.length ? Math.round(bytes / this.docs.length) : 0,
            nindexes: this.indexes.length,
        };
    }

    aggregate(pipeline: MongoDoc[], outerVars: Record<string, unknown> = {}): MongoDoc[] {
        let current: MongoDoc[] = this.docs.map((doc) => cloneValue(doc));

        for (const stage of pipeline) {
            const [stageName, stageSpec] = Object.entries(stage)[0] ?? [];
            if (!stageName) continue;

            switch (stageName) {
                case "$match":
                    if (isPlainObject(stageSpec)) {
                        current = current.filter((doc) => matchesFilter(doc, stageSpec, outerVars));
                    }
                    break;

                case "$lookup": {
                    if (!isPlainObject(stageSpec)) break;
                    const fromName = String(stageSpec.from ?? "");
                    const asField = String(stageSpec.as ?? "joined");
                    const foreignCol = this.resolveCollection(fromName);
                    const foreignDocs = foreignCol ? foreignCol.getDocsSnapshot() : [];

                    if (
                        typeof stageSpec.localField === "string" &&
                        typeof stageSpec.foreignField === "string"
                    ) {
                        const localField = stageSpec.localField;
                        const foreignField = stageSpec.foreignField;
                        current = current.map((doc) => {
                            const localVals = getPathValues(doc, localField).flatMap((v) =>
                                Array.isArray(v) ? v : [v],
                            );
                            const matches = foreignDocs
                                .filter((fDoc) => {
                                    const fVals = getPathValues(fDoc, foreignField).flatMap((v) =>
                                        Array.isArray(v) ? v : [v],
                                    );
                                    return localVals.some((lv) =>
                                        fVals.some((fv) => deepEqual(lv, fv)),
                                    );
                                })
                                .map((fDoc) => cloneValue(fDoc));
                            return { ...doc, [asField]: matches };
                        });
                    } else if (Array.isArray(stageSpec.pipeline)) {
                        const subPipeline = stageSpec.pipeline as MongoDoc[];
                        const letSpec = isPlainObject(stageSpec.let) ? stageSpec.let : {};
                        const subCollection = new MongoCollection(
                            fromName,
                            foreignDocs,
                            this.resolveCollection,
                            () => {},
                        );
                        current = current.map((doc) => {
                            const boundVars: Record<string, unknown> = { ...outerVars };
                            for (const [varName, varExpr] of Object.entries(letSpec)) {
                                boundVars[varName] = evalExpr(doc, varExpr, outerVars);
                            }
                            const joined = subCollection.aggregate(subPipeline, boundVars);
                            return { ...doc, [asField]: joined };
                        });
                    }
                    break;
                }

                case "$unwind": {
                    const pathRaw =
                        typeof stageSpec === "string"
                            ? stageSpec
                            : isPlainObject(stageSpec)
                              ? String(stageSpec.path ?? "")
                              : "";
                    const path = pathRaw.startsWith("$") ? pathRaw.slice(1) : pathRaw;
                    const preserve =
                        isPlainObject(stageSpec) && Boolean(stageSpec.preserveNullAndEmptyArrays);
                    const indexField =
                        isPlainObject(stageSpec) && typeof stageSpec.includeArrayIndex === "string"
                            ? stageSpec.includeArrayIndex
                            : null;

                    const unwound: MongoDoc[] = [];
                    for (const doc of current) {
                        const arr = getSinglePathValue(doc, path);
                        if (Array.isArray(arr) && arr.length > 0) {
                            arr.forEach((item, idx) => {
                                const copy = cloneValue(doc);
                                setPathValue(copy, path, item);
                                if (indexField) copy[indexField] = idx;
                                unwound.push(copy);
                            });
                        } else if (preserve) {
                            const copy = cloneValue(doc);
                            if (arr !== undefined) deletePathValue(copy, path);
                            if (indexField) copy[indexField] = null;
                            unwound.push(copy);
                        }
                    }
                    current = unwound;
                    break;
                }

                case "$group":
                    if (isPlainObject(stageSpec)) {
                        current = applyGroup(current, stageSpec);
                    }
                    break;

                case "$project":
                    if (isPlainObject(stageSpec)) {
                        current = current.map((doc) => applyProjection(doc, stageSpec, outerVars));
                    }
                    break;

                case "$addFields":
                case "$set":
                    if (isPlainObject(stageSpec)) {
                        current = current.map((doc) => {
                            const copy = cloneValue(doc);
                            for (const [path, expr] of Object.entries(stageSpec)) {
                                setPathValue(copy, path, evalExpr(copy, expr, outerVars));
                            }
                            return copy;
                        });
                    }
                    break;

                case "$unset": {
                    const fields = Array.isArray(stageSpec)
                        ? stageSpec.map(String)
                        : [String(stageSpec)];
                    current = current.map((doc) => {
                        const copy = cloneValue(doc);
                        for (const field of fields) deletePathValue(copy, field);
                        return copy;
                    });
                    break;
                }

                case "$sort":
                    if (isPlainObject(stageSpec)) {
                        current = sortDocs(current, stageSpec as Record<string, number>);
                    }
                    break;

                case "$skip":
                    current = current.slice(Math.max(0, Number(stageSpec ?? 0)));
                    break;

                case "$limit":
                    current = current.slice(0, Math.max(0, Number(stageSpec ?? 0)));
                    break;

                case "$count": {
                    const label = typeof stageSpec === "string" ? stageSpec : "count";
                    current = [{ [label]: current.length }];
                    break;
                }

                case "$sortByCount": {
                    const grouped = applyGroup(current, { _id: stageSpec, count: { $sum: 1 } });
                    current = sortDocs(grouped, { count: -1 });
                    break;
                }

                case "$replaceRoot":
                case "$replaceWith": {
                    const rootExpr =
                        stageName === "$replaceRoot" && isPlainObject(stageSpec)
                            ? stageSpec.newRoot
                            : stageSpec;
                    current = current.map((doc) => {
                        const evaluated = evalExpr(doc, rootExpr, outerVars);
                        return isPlainObject(evaluated)
                            ? cloneValue(evaluated)
                            : { value: evaluated };
                    });
                    break;
                }

                case "$facet": {
                    if (!isPlainObject(stageSpec)) break;
                    const facetOut: MongoDoc = {};
                    const scratch = new MongoCollection(
                        this.name,
                        current,
                        this.resolveCollection,
                        () => {},
                    );
                    for (const [facetName, subPipeline] of Object.entries(stageSpec)) {
                        if (Array.isArray(subPipeline)) {
                            facetOut[facetName] = scratch.aggregate(
                                subPipeline as MongoDoc[],
                                outerVars,
                            );
                        }
                    }
                    current = [facetOut];
                    break;
                }

                default:
                    throw new Error(`Unsupported aggregation stage: ${stageName}`);
            }
        }

        return current;
    }
}

export function createMongoSession(datasets: MongoDatasets) {
    const baseMap = (): Record<string, MongoDoc[]> => ({
        telemetry: cloneValue(datasets.telemetry) as unknown as MongoDoc[],
        alerts: cloneValue(datasets.alerts) as unknown as MongoDoc[],
        sensors: cloneValue(datasets.sensors) as unknown as MongoDoc[],
        rooms: cloneValue(datasets.rooms) as unknown as MongoDoc[],
        events: cloneValue(datasets.events) as unknown as MongoDoc[],
        hourly: cloneValue(datasets.hourly) as unknown as MongoDoc[],
        cluster: cloneValue(datasets.cluster) as unknown as MongoDoc[],
        summary: cloneValue(datasets.summary) as unknown as MongoDoc[],
        status: cloneValue(datasets.status) as unknown as MongoDoc[],
    });

    const collections = new Map<string, MongoCollection>();
    let mutated = false;

    const getCollection = (name: string): MongoCollection => {
        const existing = collections.get(name);
        if (existing) return existing;
        const seed = baseMap()[name] ?? [];
        const created = new MongoCollection(
            name,
            seed,
            (colName) => getCollection(colName),
            () => {
                mutated = true;
            },
        );
        collections.set(name, created);
        return created;
    };

    const syncLiveCollections = (nextDatasets: MongoDatasets) => {
        if (mutated) return;
        const fresh: Record<string, MongoDoc[]> = {
            telemetry: cloneValue(nextDatasets.telemetry) as unknown as MongoDoc[],
            alerts: cloneValue(nextDatasets.alerts) as unknown as MongoDoc[],
            sensors: cloneValue(nextDatasets.sensors) as unknown as MongoDoc[],
            rooms: cloneValue(nextDatasets.rooms) as unknown as MongoDoc[],
            events: cloneValue(nextDatasets.events) as unknown as MongoDoc[],
            hourly: cloneValue(nextDatasets.hourly) as unknown as MongoDoc[],
            cluster: cloneValue(nextDatasets.cluster) as unknown as MongoDoc[],
            summary: cloneValue(nextDatasets.summary) as unknown as MongoDoc[],
            status: cloneValue(nextDatasets.status) as unknown as MongoDoc[],
        };
        for (const [name, docs] of Object.entries(fresh)) {
            collections.set(
                name,
                new MongoCollection(
                    name,
                    docs,
                    (colName) => getCollection(colName),
                    () => {
                        mutated = true;
                    },
                ),
            );
        }
    };

    syncLiveCollections(datasets);

    const resetSession = (latestDatasets: MongoDatasets) => {
        mutated = false;
        collections.clear();
        syncLiveCollections(latestDatasets);
    };

    const execute = (rawScript: string): MongoExecutionResult => {
        const started = performance.now();
        const logs: string[] = [];

        const trimmed = rawScript.trim();
        if (!trimmed) {
            return {
                ok: true,
                result: null,
                logs,
                durationMs: 0,
                collectionsMutated: mutated,
            };
        }

        const shellCmd = trimmed.replace(/;+$/, "").trim();
        if (/^show\s+collections$/i.test(shellCmd)) {
            return {
                ok: true,
                result: Array.from(collections.keys()),
                logs,
                durationMs: Number((performance.now() - started).toFixed(2)),
                collectionsMutated: mutated,
            };
        }
        if (/^show\s+(dbs|databases)$/i.test(shellCmd)) {
            const totalBytes = Array.from(collections.values()).reduce(
                (acc, col) => acc + col.stats().size,
                0,
            );
            return {
                ok: true,
                result: [
                    { name: "iothings_bham_01", sizeOnDisk: totalBytes, empty: false },
                    { name: "admin", sizeOnDisk: 40960, empty: false },
                    { name: "local", sizeOnDisk: 98304, empty: false },
                ],
                logs,
                durationMs: Number((performance.now() - started).toFixed(2)),
                collectionsMutated: mutated,
            };
        }

        const dbBase = {
            getName: () => "iothings_bham_01",
            getCollectionNames: () => Array.from(collections.keys()),
            getCollectionInfos: () =>
                Array.from(collections.entries()).map(([name, col]) => ({
                    name,
                    type: "collection",
                    options: {},
                    info: { readOnly: false },
                    count: col.countDocuments(),
                })),
            getCollection: (name: string) => getCollection(name),
            createCollection: (name: string) => {
                getCollection(name);
                return { ok: 1 };
            },
            stats: () => {
                const entries = Array.from(collections.values()).map((col) => col.stats());
                const objects = entries.reduce((sum, item) => sum + item.count, 0);
                const dataSize = entries.reduce((sum, item) => sum + item.size, 0);
                return {
                    db: "iothings_bham_01",
                    collections: entries.length,
                    objects,
                    avgObjSize: objects ? Math.round(dataSize / objects) : 0,
                    dataSize,
                    ok: 1,
                };
            },
            runCommand: (cmd: MongoDoc) => {
                if ("ping" in cmd) return { ok: 1 };
                if ("dbStats" in cmd) return dbBase.stats();
                if ("collStats" in cmd) return getCollection(String(cmd.collStats)).stats();
                if ("replSetGetStatus" in cmd) return rs.status();
                if ("count" in cmd) {
                    return {
                        n: getCollection(String(cmd.count)).countDocuments(
                            isPlainObject(cmd.query) ? cmd.query : undefined,
                        ),
                        ok: 1,
                    };
                }
                if ("distinct" in cmd && typeof cmd.key === "string") {
                    return {
                        values: getCollection(String(cmd.distinct)).distinct(
                            cmd.key,
                            isPlainObject(cmd.query) ? cmd.query : undefined,
                        ),
                        ok: 1,
                    };
                }
                if ("aggregate" in cmd && Array.isArray(cmd.pipeline)) {
                    return {
                        cursor: {
                            firstBatch: getCollection(String(cmd.aggregate)).aggregate(
                                cmd.pipeline as MongoDoc[],
                            ),
                        },
                        ok: 1,
                    };
                }
                return { ok: 1 };
            },
        };

        const db = new Proxy(dbBase, {
            get(target, prop, receiver) {
                if (typeof prop === "string" && !(prop in target)) {
                    return getCollection(prop);
                }
                return Reflect.get(target, prop, receiver);
            },
        });

        const rs = {
            status: () => ({
                set: "rs0",
                date: new Date().toISOString(),
                members: cloneValue(datasets.cluster),
                ok: 1,
            }),
            isMaster: () => ({
                setName: "rs0",
                ismaster: true,
                primary:
                    datasets.cluster.find((m) => m.stateStr === "PRIMARY")?.name ?? "mongo1:27017",
                hosts: datasets.cluster.map((m) => m.name),
                ok: 1,
            }),
            hello() {
                return this.isMaster();
            },
        };

        const formatLogArg = (arg: unknown) =>
            typeof arg === "string" ? arg : JSON.stringify(arg, null, 2);

        const print = (...args: unknown[]) => {
            logs.push(args.map(formatLogArg).join(" "));
        };

        const sandboxConsole = {
            log: print,
            info: print,
            warn: print,
            error: print,
        };

        const ISODate = (value?: string) =>
            value ? new Date(value).toISOString() : new Date().toISOString();
        const ObjectId = (id?: string) => id ?? generateObjectId();
        const NumberInt = (n: number | string) => parseInt(String(n), 10);
        const NumberLong = (n: number | string) => parseInt(String(n), 10);

        const materialize = (val: unknown): unknown => {
            if (val && typeof val === "object" && CURSOR_BRAND in val) {
                return (val as MongoCursor).toArray();
            }
            if (Array.isArray(val)) return val.map(materialize);
            return val;
        };

        const preparedBody = prepareScriptWithImplicitReturn(trimmed);

        try {
            const runner = new Function(
                "db",
                "rs",
                "print",
                "printjson",
                "console",
                "ISODate",
                "ObjectId",
                "NumberInt",
                "NumberLong",
                `"use strict";\n${preparedBody}`,
            );

            const rawResult = runner(
                db,
                rs,
                print,
                print,
                sandboxConsole,
                ISODate,
                ObjectId,
                NumberInt,
                NumberLong,
            );

            return {
                ok: true,
                result: materialize(rawResult),
                logs,
                durationMs: Number((performance.now() - started).toFixed(2)),
                collectionsMutated: mutated,
            };
        } catch (err) {
            return {
                ok: false,
                result: null,
                logs,
                durationMs: Number((performance.now() - started).toFixed(2)),
                collectionsMutated: mutated,
                error: err instanceof Error ? err.message : String(err),
            };
        }
    };

    return {
        execute,
        syncLiveCollections,
        resetSession,
        getCollectionCounts: () =>
            Object.fromEntries(
                Array.from(collections.entries()).map(([name, col]) => [
                    name,
                    col.countDocuments(),
                ]),
            ),
    };
}

function splitTopLevelStatements(source: string): string[] {
    const statements: string[] = [];
    let current = "";
    let depthBrace = 0;
    let depthBracket = 0;
    let depthParen = 0;
    let quote: '"' | "'" | "`" | null = null;
    let inLineComment = false;
    let inBlockComment = false;

    for (let i = 0; i < source.length; i++) {
        const ch = source[i];
        const next = source[i + 1];

        if (inLineComment) {
            current += ch;
            if (ch === "\n") inLineComment = false;
            continue;
        }
        if (inBlockComment) {
            current += ch;
            if (ch === "*" && next === "/") {
                current += next;
                i++;
                inBlockComment = false;
            }
            continue;
        }
        if (quote) {
            current += ch;
            if (ch === "\\") {
                if (i + 1 < source.length) {
                    current += source[i + 1];
                    i++;
                }
            } else if (ch === quote) {
                quote = null;
            }
            continue;
        }

        if (ch === "/" && next === "/") {
            inLineComment = true;
            current += ch + next;
            i++;
            continue;
        }
        if (ch === "/" && next === "*") {
            inBlockComment = true;
            current += ch + next;
            i++;
            continue;
        }
        if (ch === '"' || ch === "'" || ch === "`") {
            quote = ch;
            current += ch;
            continue;
        }

        if (ch === "{") depthBrace++;
        else if (ch === "}") depthBrace = Math.max(0, depthBrace - 1);
        else if (ch === "[") depthBracket++;
        else if (ch === "]") depthBracket = Math.max(0, depthBracket - 1);
        else if (ch === "(") depthParen++;
        else if (ch === ")") depthParen = Math.max(0, depthParen - 1);

        if (ch === ";" && depthBrace === 0 && depthBracket === 0 && depthParen === 0) {
            if (current.trim()) statements.push(current.trim());
            current = "";
            continue;
        }
        current += ch;
    }

    if (current.trim()) statements.push(current.trim());
    return statements;
}

function stripLeadingComments(stmt: string): string {
    let s = stmt.trim();
    while (true) {
        if (s.startsWith("//")) {
            const nl = s.indexOf("\n");
            s = nl === -1 ? "" : s.slice(nl + 1).trim();
        } else if (s.startsWith("/*")) {
            const end = s.indexOf("*/");
            s = end === -1 ? "" : s.slice(end + 2).trim();
        } else {
            break;
        }
    }
    return s;
}

function prepareScriptWithImplicitReturn(script: string): string {
    const statements = splitTopLevelStatements(script);
    if (statements.length === 0) return "";

    const lastIdx = statements.length - 1;
    const lastClean = stripLeadingComments(statements[lastIdx]);
    if (!lastClean) return statements.join(";\n");

    const nonExpressionPrefixes = [
        "return",
        "const ",
        "let ",
        "var ",
        "function ",
        "for ",
        "for(",
        "while ",
        "while(",
        "if ",
        "if(",
        "switch ",
        "switch(",
        "throw ",
        "try ",
        "try{",
    ];
    const startsNonExpr = nonExpressionPrefixes.some((prefix) => lastClean.startsWith(prefix));
    if (startsNonExpr) {
        return statements.join(";\n");
    }

    const head = statements.slice(0, lastIdx).join(";\n");
    return `${head ? `${head};\n` : ""}return (\n${lastClean}\n);`;
}
