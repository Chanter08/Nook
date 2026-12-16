// Promise.race also settles if Android WebView does not promptly reject
// an aborted fetch. The late result cannot update the list.
export async function shoppingDeadline<T>(run:(signal:AbortSignal)=>Promise<T>,ms=12000):Promise<T>{
  const controller=new AbortController();
  let timer:ReturnType<typeof setTimeout>|undefined;
  const timeout=new Promise<never>((_,reject)=>{
    timer=setTimeout(()=>{
      const error=new Error("Shopping request timed out");
      error.name="TimeoutError";
      reject(error);
      controller.abort();
    },ms);
  });
  try{return await Promise.race([Promise.resolve().then(()=>run(controller.signal)),timeout]);}
  finally{clearTimeout(timer);}
}
