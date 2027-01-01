import 'dotenv/config'
import { geminiConfigured, geminiModel } from '../src/gemini.js'
if(!geminiConfigured()){console.error('Add GEMINI_API_KEY to server/.env first.');process.exit(1)}
let failed=false
for(const mode of ['quick','detailed','advanced','vision']){
  const model=geminiModel(mode)
  try{
    if(!/^[a-zA-Z0-9._-]+$/.test(model))throw Error('Invalid model ID')
    const res=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model),{headers:{'x-goog-api-key':process.env.GEMINI_API_KEY.trim()},redirect:'error',signal:AbortSignal.timeout(20000)})
    if(!res.ok)throw Error('HTTP '+res.status)
    const info=await res.json()
    if(!info.supportedGenerationMethods?.includes('generateContent'))throw Error('generateContent is not supported')
    console.log(mode+': '+model+' — available')
  }catch(e){failed=true;console.error(mode+': '+model+' — '+e.message)}
}
if(failed)process.exitCode=1