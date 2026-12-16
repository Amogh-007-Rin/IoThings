import { MongoClient } from "mongodb";
import chalk from "chalk";

const replicaSetName = "rs0";
const defaultMongoUrl =
    "mongodb://127.0.0.1:27017,127.0.0.1:27018,127.0.0.1:27019/admin?replicaSet=rs0";
const mongoUrl = process.env.MONGO_URL ?? defaultMongoUrl;
const statusOnly =
    Bun.argv.includes("--status-only") ||
    process.env.FAILOVER_TEST === "false" ||
    process.env.FAILOVER_TEST === "0";
const electionTimeoutSeconds = Number(process.env.FAILOVER_STEPDOWN_SECONDS ?? 10);
const pollIntervalMilliseconds = 1000;
const maxPollAttempts = 30;

function sleep(milliseconds: number) {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function getPrimary(status: Record<string, any>) {
    return status.members?.find((member: Record<string, any>) => member.stateStr === "PRIMARY");
}

function getHealthyMembers(status: Record<string, any>) {
    return (status.members ?? []).filter((member: Record<string, any>) => member.health === 1);
}

function isExpectedStepDownError(error: any) {
    const expectedCodes = new Set([91, 189, 11600, 11602]);
    const message = String(error?.message ?? error ?? "");

    return (
        expectedCodes.has(error?.code) ||
        /not primary/i.test(message) ||
        /stepped down/i.test(message) ||
        /repl state change/i.test(message) ||
        /connection .*closed/i.test(message) ||
        /socket/i.test(message)
    );
}

function formatDate(value: Date | undefined) {
    return value instanceof Date ? value.toISOString() : "unavailable";
}

function printStatus(status: Record<string, any>, label: string) {
    const primary = getPrimary(status);
    const healthyMembers = getHealthyMembers(status);
    const members = status.members ?? [];

    console.log("");
    console.log(chalk.bold.cyan("=".repeat(72)));
    console.log(chalk.bold.cyan(label));
    console.log(chalk.bold.cyan("=".repeat(72)));
    console.log("Replica set: " + chalk.bold(status.set ?? replicaSetName));
    console.log("Status time: " + formatDate(status.date));
    console.log(
        "Members: " +
            chalk.bold(String(members.length)) +
            " total, " +
            chalk.green(String(healthyMembers.length)) +
            " healthy",
    );
    console.log(
        "Primary: " + (primary ? chalk.green(primary.name) : chalk.red("no primary elected")),
    );

    for (const member of members) {
        const isHealthy = member.health === 1;
        const state =
            member.stateStr === "PRIMARY"
                ? chalk.green(member.stateStr)
                : isHealthy
                  ? chalk.yellow(member.stateStr)
                  : chalk.red(member.stateStr);
        const uptime = member.uptime === undefined ? "n/a" : member.uptime + "s";

        console.log(
            "  [" +
                member._id +
                "] " +
                member.name +
                " | state=" +
                state +
                " | health=" +
                (isHealthy ? chalk.green("1") : chalk.red(String(member.health))) +
                " | uptime=" +
                uptime,
        );
    }
}

async function readReplicaStatus(client: MongoClient) {
    const result = await client.db("admin").command({ replSetGetStatus: 1 });

    if (result.ok !== 1) {
        throw new Error("replSetGetStatus failed: " + (result.errmsg ?? JSON.stringify(result)));
    }

    return result;
}

async function waitForNewPrimary(
    client: MongoClient,
    previousPrimaryName: string,
): Promise<Record<string, any>> {
    for (let attempt = 1; attempt <= maxPollAttempts; attempt += 1) {
        try {
            const status = await readReplicaStatus(client);
            const primary = getPrimary(status);

            if (primary && primary.name !== previousPrimaryName) {
                console.log(
                    chalk.green(
                        "New primary elected after " +
                            attempt +
                            " polling attempt(s): " +
                            primary.name,
                    ),
                );
                return status;
            }

            console.log(
                chalk.gray(
                    "Waiting for a different primary (" + attempt + "/" + maxPollAttempts + ")...",
                ),
            );
        } catch (error) {
            console.log(
                chalk.gray(
                    "Replica status temporarily unavailable during election: " +
                        (error as Error).message,
                ),
            );
        }

        await sleep(pollIntervalMilliseconds);
    }

    throw new Error("A new primary was not elected within " + maxPollAttempts + " seconds.");
}

async function runAutomatedFailoverTest(client: MongoClient, initialStatus: Record<string, any>) {
    const initialPrimary = getPrimary(initialStatus);
    const healthyMembers = getHealthyMembers(initialStatus);

    if (!initialPrimary) {
        throw new Error("Failover test cannot start because there is no primary.");
    }

    if (healthyMembers.length < 2) {
        throw new Error(
            "Failover test requires at least two healthy replica-set members; found " +
                healthyMembers.length +
                ".",
        );
    }

    console.log("");
    console.log(chalk.bold.magenta("Starting automated failover test"));
    console.log(
        "The current primary " +
            chalk.bold(initialPrimary.name) +
            " will step down for " +
            electionTimeoutSeconds +
            " seconds.",
    );

    const stepDownClient = new MongoClient(
        "mongodb://" + initialPrimary.name + "/admin?directConnection=true",
        {
            serverSelectionTimeoutMS: 5000,
            connectTimeoutMS: 5000,
            retryWrites: false,
        },
    );

    await stepDownClient.connect();

    try {
        try {
            await stepDownClient.db("admin").command({
                replSetStepDown: electionTimeoutSeconds,
                force: true,
            });
            console.log(chalk.yellow("Step-down command returned without an error."));
        } catch (error) {
            if (!isExpectedStepDownError(error)) {
                throw error;
            }

            console.log(
                chalk.yellow(
                    "Primary connection closed as expected during step-down: " +
                        (error as Error).message,
                ),
            );
        }
    } finally {
        await stepDownClient.close();
    }

    const failoverStatus = await waitForNewPrimary(client, initialPrimary.name);
    printStatus(failoverStatus, "Replica-set health after automated failover");

    const replacementPrimary = getPrimary(failoverStatus);
    const healthyAfterFailover = getHealthyMembers(failoverStatus);

    if (!replacementPrimary || healthyAfterFailover.length !== healthyMembers.length) {
        throw new Error("Failover completed with an unhealthy or incomplete replica set.");
    }

    console.log(
        chalk.bold.green(
            "PASS: automated failover succeeded. " +
                initialPrimary.name +
                " stepped down and " +
                replacementPrimary.name +
                " became primary.",
        ),
    );
}

async function main() {
    const client = new MongoClient(mongoUrl, {
        directConnection: false,
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 5000,
        retryWrites: false,
        heartbeatFrequencyMS: 500,
    });

    try {
        console.log(chalk.bold("IoThings MongoDB replica-set diagnostics"));
        console.log("Connection: " + mongoUrl.replace(/:\/\/[^@]*@/, "://***@"));
        console.log("Mode: " + (statusOnly ? "status only" : "status plus failover test"));

        await client.connect();

        const initialStatus = await readReplicaStatus(client);
        printStatus(initialStatus, "Replica-set health from rs.status()");

        if (!statusOnly) {
            await runAutomatedFailoverTest(client, initialStatus);
        } else {
            console.log(chalk.gray("Failover test skipped."));
        }

        console.log("");
        console.log(chalk.bold.green("Replica diagnostics completed successfully."));
    } finally {
        await client.close();
    }
}

await main().catch((error) => {
    console.error(chalk.bold.red("Replica diagnostics failed: " + error.message));
    process.exitCode = 1;
});
