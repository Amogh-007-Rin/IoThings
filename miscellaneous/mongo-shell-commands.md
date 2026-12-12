# MongoDB Shell (`mongosh`) Command Reference

Here is a quick-reference guide for commonly used **MongoDB Shell** (`mongosh`) commands, structured for database administration and development.

---

## 1. Connecting and Helpers

Run these commands from your terminal to connect to a instance, or inside the shell to get assistance.

- `mongosh` — **Connects** to a local MongoDB instance on the default port `27017`.
- `mongosh "mongodb://<host>:<port>"` — **Connects** to a specific remote MongoDB instance.
- `help` — **Lists** all available high-level help options.
- `db.help()` — **Shows** help for database-level methods.
- `db.<collection>.help()` — **Shows** help for collection-level methods.
- `cls` — **Clears** the terminal screen.
- `quit()` or `exit` — **Exits** the current shell session.

---

## 2. Database Management

- `show dbs` or `show databases` — **Lists** all databases on the server.
- `db` — **Prints** the name of the current active database context.
- `use <db_name>` — **Switches** the context to `<db_name>`. If the database doesn't exist, it creates it implicitly when data is first inserted.
- `db.stats()` — **Returns** storage statistics for the current database.
- `db.dropDatabase()` — **Removes** the current database permanently.

---

## 3. Collection Management

- `show collections` — **Lists** all collections in the current database.
- `db.createCollection("<name>")` — **Creates** an explicit, empty collection.
- `db.<collection_name>.renameCollection("<new_name>")` — **Renames** an existing collection.
- `db.<collection_name>.drop()` — **Removes** a collection and all its documents.

---

## 4. CRUD Operations (Data Manipulation)

### Create (Insert)

- `db.<collection>.insertOne({ field: "value" })` — **Inserts** a single document.
- `db.<collection>.insertMany([{ f: 1 }, { f: 2 }])` — **Inserts** multiple documents provided as an array.

### Read (Find)

- `db.<collection>.find()` — **Retrieves** all documents within the collection.
- `db.<collection>.find({ status: "A" })` — **Retrieves** documents matching the specified filter criteria.
- `db.<collection>.findOne({ _id: 1 })` — **Retrieves** the first single document that matches the criteria.
- `db.<collection>.find().limit(5)` — **Limits** the output to a maximum of 5 documents.
- `db.<collection>.find().sort({ age: 1 })` — **Sorts** results by `age` in ascending order (`1`) or descending order (`-1`).
- `db.<collection>.countDocuments({ status: "A" })` — **Counts** the number of documents matching the query.

### Update

- `db.<collection>.updateOne({ _id: 1 }, { $set: { status: "B" } })` — **Modifies** the first document matching the filter.
- `db.<collection>.updateMany({ status: "A" }, { $set: { status: "B" } })` — **Modifies** all documents matching the filter.
- `db.<collection>.replaceOne({ _id: 1 }, { newField: "value" })` — **Replaces** the entire document (except `_id`) with a new document.

### Delete

- `db.<collection>.deleteOne({ _id: 1 })` — **Deletes** the first document matching the filter.
- `db.<collection>.deleteMany({ status: "B" })` — **Deletes** all documents matching the filter.

---

## 5. Indexes

- `db.<collection>.getIndexes()` — **Returns** an array of all indexes on the collection.
- `db.<collection>.createIndex({ email: 1 }, { unique: true })` — **Creates** an ascending unique index on the `email` field.
- `db.<collection>.dropIndex("index_name_1")` — **Removes** the specified index from the collection.
