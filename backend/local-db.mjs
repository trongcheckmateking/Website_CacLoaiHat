import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';

export function openLocalDatabase(path) {
  const db=new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;');
  db.exec('CREATE TABLE IF NOT EXISTS local_migrations(name TEXT PRIMARY KEY)');
  function transaction(action) {
    db.exec('BEGIN IMMEDIATE');
    try { const result=action(); db.exec('COMMIT'); return result; }
    catch(error){db.exec('ROLLBACK');throw error;}
  }
  for(const name of readdirSync('drizzle').filter(name=>name.endsWith('.sql')).sort()){
    transaction(()=>{
      if(db.prepare('SELECT 1 FROM local_migrations WHERE name=?').get(name))return;
      db.exec(readFileSync('drizzle/'+name,'utf8'));
      db.prepare('INSERT INTO local_migrations VALUES(?)').run(name);
    });
  }
  function statement(sql,args=[]) {
    const query=db.prepare(sql);
    return {
      bind:(...values)=>statement(sql,values),
      first:()=>query.get(...args),
      all:()=>({results:query.all(...args)}),
      run:()=>query.run(...args)
    };
  }
  return {prepare:statement,batch:statements=>transaction(()=>statements.map(s=>s.run())),close:()=>db.close()};
}
