export async function withPhotoTimeout<T>(run:(signal:AbortSignal)=>Promise<T>):Promise<T>{
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),30000);
 try{return await run(controller.signal)}finally{clearTimeout(timer)}
}
