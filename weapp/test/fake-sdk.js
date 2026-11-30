// 测试用的内存版 wx-server-sdk，只实现云函数里用到的部分。
let currentOpenid = "";
let counter = 0;
const collections = new Map();

function table(name) {
  if (!collections.has(name)) collections.set(name, new Map());
  return collections.get(name);
}

function clone(value) {
  return structuredClone(value);
}

function op(name, value) {
  return { __op: name, value };
}

function comparable(value) {
  return value instanceof Date ? value.getTime() : value;
}

function test(value, cond) {
  if (cond && typeof cond === "object" && cond.__op) {
    const v = comparable(value);
    const c = Array.isArray(cond.value) ? cond.value.map(comparable) : comparable(cond.value);
    switch (cond.__op) {
      case "in":
        return c.includes(v);
      case "lt":
        return v < c;
      case "gt":
        return v > c;
      case "neq":
        return v !== c;
      default:
        throw new Error(`unsupported op ${cond.__op}`);
    }
  }
  return comparable(value) === comparable(cond);
}

function matches(doc, where) {
  return Object.entries(where).every(([key, cond]) => test(doc[key], cond));
}

class Query {
  constructor(name, where = {}, order = null, skipN = 0, limitN = 100) {
    Object.assign(this, { name, whereObj: where, order, skipN, limitN });
  }
  where(where) {
    return new Query(this.name, where, this.order, this.skipN, this.limitN);
  }
  orderBy(field, direction) {
    return new Query(this.name, this.whereObj, { field, direction }, this.skipN, this.limitN);
  }
  skip(n) {
    return new Query(this.name, this.whereObj, this.order, n, this.limitN);
  }
  limit(n) {
    if (n > 1000) throw new Error("limit over 1000");
    return new Query(this.name, this.whereObj, this.order, this.skipN, n);
  }
  rows() {
    let rows = [...table(this.name).values()].filter((doc) => matches(doc, this.whereObj));
    if (this.order) {
      const { field, direction } = this.order;
      rows.sort((a, b) => (comparable(a[field]) - comparable(b[field])) * (direction === "desc" ? -1 : 1));
    }
    return rows;
  }
  async get() {
    return { data: clone(this.rows().slice(this.skipN, this.skipN + this.limitN)) };
  }
  async count() {
    return { total: this.rows().length };
  }
  async update({ data }) {
    const rows = this.rows();
    for (const doc of rows) Object.assign(doc, clone(data));
    return { stats: { updated: rows.length } };
  }
  async remove() {
    const rows = this.rows();
    for (const doc of rows) table(this.name).delete(doc._id);
    return { stats: { removed: rows.length } };
  }
}

class Collection extends Query {
  constructor(name) {
    super(name);
  }
  doc(id) {
    const name = this.name;
    return {
      async get() {
        const doc = table(name).get(id);
        if (!doc) throw new Error(`document.get:fail document with _id ${id} does not exist`);
        return { data: clone(doc) };
      },
      async set({ data }) {
        table(name).set(id, { ...clone(data), _id: id });
        return {};
      },
      async update({ data }) {
        const doc = table(name).get(id);
        if (!doc) throw new Error(`document.update:fail ${id} does not exist`);
        Object.assign(doc, clone(data));
        return { stats: { updated: 1 } };
      },
      async remove() {
        if (!table(name).has(id)) throw new Error(`document.remove:fail ${id} does not exist`);
        table(name).delete(id);
        return { stats: { removed: 1 } };
      },
    };
  }
  async add({ data }) {
    counter += 1;
    const id = `${this.name}-${counter}`;
    table(this.name).set(id, { ...clone(data), _id: id });
    return { _id: id };
  }
}

const command = {
  in: (value) => op("in", value),
  lt: (value) => op("lt", value),
  gt: (value) => op("gt", value),
  neq: (value) => op("neq", value),
};

module.exports = {
  DYNAMIC_CURRENT_ENV: "test-env",
  init() {},
  database() {
    return { collection: (name) => new Collection(name), command };
  },
  getWXContext() {
    return { OPENID: currentOpenid };
  },
  openapi: {
    security: {
      async msgSecCheck({ content }) {
        return { result: { suggest: content.includes("违规词") ? "risky" : "pass" } };
      },
    },
  },
  // 测试辅助
  __as(openid) {
    currentOpenid = openid;
  },
  __dump(name) {
    return [...table(name).values()];
  },
  __reset() {
    collections.clear();
    counter = 0;
  },
};
