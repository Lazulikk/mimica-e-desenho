const encode = new TextEncoder(), decode = new TextDecoder();
export class Store {
  constructor(storage) {
    this.storage = storage;
    this.sql = storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS parts (name TEXT, n INTEGER, data BLOB, PRIMARY KEY(name,n))');
    this.sql.exec('CREATE TABLE IF NOT EXISTS pictures (id TEXT PRIMARY KEY, path TEXT, type TEXT, revision INTEGER)');
  }
  read(name) {
    const pieces = this.sql.exec('SELECT data FROM parts WHERE name=? ORDER BY n',name).toArray();
    if (!pieces.length) return null;
    const bytes = new Uint8Array(pieces.reduce((sum,p) => sum + p.data.byteLength, 0));
    let pos = 0;
    for (const p of pieces) { bytes.set(new Uint8Array(p.data),pos); pos += p.data.byteLength; }
    return bytes;
  }
  write(name, bytes) {
    const size = 1024 * 1024;
    let n = 0;
    for (let pos = 0; pos < bytes.length; pos += size)
      this.sql.exec('INSERT OR REPLACE INTO parts VALUES(?,?,?)',name,n++,bytes.slice(pos,pos+size).buffer);
    this.sql.exec('DELETE FROM parts WHERE name=? AND n>=?',name,n);
  }
  load() {
    const bytes = this.read('match');
    return bytes ? JSON.parse(decode.decode(bytes)) : null;
  }
  save(data) {
    const bytes = encode.encode(JSON.stringify(data));
    this.storage.transactionSync(() => this.write('match', bytes));
  }
  images() { return this.sql.exec('SELECT * FROM pictures').toArray(); }
  upload(id, path, type, data) {
    this.storage.transactionSync(() => {
      this.write('art:' + id, data);
      this.sql.exec('INSERT OR REPLACE INTO pictures VALUES(?,?,?,?)',id,path,type,Date.now());
    });
  }
}
