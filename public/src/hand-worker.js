// Classic worker: the MediaPipe WASM loader uses importScripts.
let detector,create,delegate;
async function start(){
  const root=new URL('../vendor/mediapipe/',self.location.href);
  const {HandLandmarker,FilesetResolver}=await import(new URL('vision_bundle.mjs',root).href);
  const files=await FilesetResolver.forVisionTasks(new URL('wasm',root).href);
  create=async backend=>HandLandmarker.createFromOptions(files,{
      baseOptions:{modelAssetPath:new URL('hand_landmarker.task',root).href,delegate:backend},
      canvas:new OffscreenCanvas(1,1),runningMode:'VIDEO',numHands:2,
      minHandDetectionConfidence:.49,minHandPresenceConfidence:.46,minTrackingConfidence:.46
    });
  delegate=new URL(self.location.href).searchParams.get('delegate')==='GPU'?'GPU':'CPU';
  try{detector=await create(delegate);}catch(error){if(delegate==='CPU')throw error;delegate='CPU';detector=await create(delegate);}
  postMessage({ready:true,delegate});
}
self.onmessage=async ({data})=>{
  const {frame,time}=data;
  try{
    let result;
    try{result=detector.detectForVideo(frame,time);}catch(error){
      if(delegate==='CPU')throw error;
      detector.close();delegate='CPU';detector=await create(delegate);
      result=detector.detectForVideo(frame,time);
    }
    postMessage({landmarks:result.landmarks,delegate});
  }catch(error){postMessage({error:String(error)});}
  finally{frame.close();}
};
start().catch(error=>postMessage({error:String(error)}));
