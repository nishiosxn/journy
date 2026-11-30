
let engine,styles={};
self.onmessage=async e=>{
 const {id,text,voice}=e.data;const begin=performance.now();
 try{
  if(typeof text!=='string'||!text.trim()||text.length>3000||!['F1','M1'].includes(voice))throw Error('Invalid request');
  engine??=await loadTextToSpeech('./voice/onnx',{executionProviders:['wasm'],graphOptimizationLevel:'all'});
  styles[voice]??=await loadVoiceStyle(['./voice/voice_styles/'+voice+'.json']);
  const result=await engine.textToSpeech.call(text,'fr',styles[voice],4,1.0);
  const wav=writeWavFile(result.wav,engine.textToSpeech.sampleRate);
  self.postMessage({id,ok:true,audio:wav,ms:Math.round(performance.now()-begin)},[wav]);
 }catch(error){self.postMessage({id,ok:false,error:String(error)})}
};
