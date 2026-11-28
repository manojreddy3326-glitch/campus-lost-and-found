/**
 * In-memory stand-in for the Mongoose models.
 *
 * It implements only the query surface the routes actually use, so the whole
 * REST API can be exercised by Postman / Newman on a machine where MongoDB is
 * not running. The production code path is untouched: nothing in
 * models/, routes/ or server.js knows this file exists.
 */
const crypto = require("crypto");

const newId = () => crypto.randomBytes(12).toString("hex");

const asId = (value) => (value && value._id ? String(value._id) : String(value));

const matchValue = (docValue, condition) => {
  if (condition instanceof RegExp) return condition.test(String(docValue || ""));
  if (condition && typeof condition === "object") {
    if ("$in" in condition) {
      return condition.$in.map(asId).includes(asId(docValue));
    }
    if ("$regex" in condition) {
      const flags = condition.$options || "";
      return new RegExp(condition.$regex, flags).test(String(docValue || ""));
    }
    if ("$ne" in condition) return asId(docValue) !== asId(condition.$ne);
  }
  if (docValue instanceof Date || condition instanceof Date) {
    return new Date(docValue).getTime() === new Date(condition).getTime();
  }
  return asId(docValue) === asId(condition);
};

const matches = (doc, filter = {}) => {
  return Object.entries(filter).every(([key, condition]) => {
    if (key === "$or") {
      return condition.some((branch) => matches(doc, branch));
    }
    if (key === "$and") {
      return condition.every((branch) => matches(doc, branch));
    }
    return matchValue(doc[key], condition);
  });
};

const sortDocs = (docs, spec = {}) => {
  const [[field, direction]] = Object.entries(spec);
  return [...docs].sort((a, b) => {
    const left = a[field] instanceof Date ? a[field].getTime() : a[field];
    const right = b[field] instanceof Date ? b[field].getTime() : b[field];
    if (left === right) return 0;
    return (left > right ? 1 : -1) * (direction < 0 ? -1 : 1);
  });
};

/** Thenable query object: await Model.find(x).sort(y).limit(n) */
class Query {
  constructor(run) {
    this.run = run;
    this.options = { sort: null, skip: 0, limit: null };
  }

  sort(spec) {
    this.options.sort = spec;
    return this;
  }

  skip(value) {
    this.options.skip = value;
    return this;
  }

  limit(value) {
    this.options.limit = value;
    return this;
  }

  then(resolve, reject) {
    try {
      resolve(this.run(this.options));
    } catch (error) {
      reject(error);
    }
  }
}

const hydrate = (record) => {
  const doc = { ...record };
  doc.save = async () => {
    Object.assign(record, doc, { updatedAt: new Date() });
    return hydrate(record);
  };
  doc.deleteOne = async () => doc;
  return doc;
};

class MemoryModel {
  constructor(name, defaults = {}) {
    this.name = name;
    this.records = [];
    this.defaults = defaults;
  }

  _insert(data) {
    const now = new Date();
    const record = {
      _id: newId(),
      ...this.defaults,
      ...data,
      createdAt: now,
      updatedAt: now,
    };
    Object.keys(record).forEach((key) => {
      if (record[key] === undefined) delete record[key];
    });
    this.records.push(record);
    return hydrate(record);
  }

  find(filter = {}) {
    return new Query(({ sort, skip, limit }) => {
      let rows = this.records.filter((doc) => matches(doc, filter));
      if (sort) rows = sortDocs(rows, sort);
      if (skip) rows = rows.slice(skip);
      if (limit) rows = rows.slice(0, limit);
      return rows.map(hydrate);
    });
  }

  findOne(filter = {}) {
    const found = this.records.find((doc) => matches(doc, filter));
    return Promise.resolve(found ? hydrate(found) : null);
  }

  findById(id) {
    return this.findOne({ _id: id });
  }

  countDocuments(filter = {}) {
    return Promise.resolve(this.records.filter((doc) => matches(doc, filter)).length);
  }

  create(data) {
    return Promise.resolve(this._insert(data));
  }

  findByIdAndUpdate(id, updates, options = {}) {
    const record = this.records.find((doc) => asId(doc._id) === asId(id));
    if (!record) return Promise.resolve(null);
    Object.assign(record, updates, { updatedAt: new Date() });
    return Promise.resolve(options.new === false ? hydrate(record) : hydrate(record));
  }

  findByIdAndDelete(id) {
    const index = this.records.findIndex((doc) => asId(doc._id) === asId(id));
    if (index === -1) return Promise.resolve(null);
    const [removed] = this.records.splice(index, 1);
    return Promise.resolve(hydrate(removed));
  }

  deleteMany(filter = {}) {
    const before = this.records.length;
    this.records = this.records.filter((doc) => !matches(doc, filter));
    return Promise.resolve({ deletedCount: before - this.records.length });
  }
}

module.exports = { MemoryModel, newId };
