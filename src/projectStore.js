const defaultProjects=[
 {id:'mobile-app-design',name:'Mobile App Design',updated:0},
 {id:'car-design',name:'Car Design',updated:-86_400_000},
];

export function readProjects(storage,now=Date.now){
 try{
  storage=storage??globalThis.localStorage;
  const saved=JSON.parse(storage?.getItem('faber-projects')||'null');
  return Array.isArray(saved)&&saved.length?saved:defaultProjects.map(project=>({...project,updated:now()+project.updated}));
 }catch{return defaultProjects.map(project=>({...project,updated:now()+project.updated}));}
}
export function saveProjects(projects,storage){try{storage=storage??globalThis.localStorage;storage?.setItem('faber-projects',JSON.stringify(projects));}catch{}return projects;}
export function createProject(title,{id=globalThis.crypto?.randomUUID?.()||`board-${Date.now()}`,now=Date.now}={}){return {id,name:String(title||'').trim().slice(0,80)||'Untitled',updated:now()};}
export function upsertProject(projects,project){return [project,...projects.filter(item=>item.id!==project.id)];}
export function deleteProject(projects,id){return projects.filter(project=>project.id!==id);}
export function renameProject(projects,id,title,now=Date.now){const name=String(title||'').trim().slice(0,80);return projects.map(project=>project.id===id?{...project,name:name||project.name,updated:now()}:project);}
