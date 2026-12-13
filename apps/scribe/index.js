import { initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { defineSecret } from 'firebase-functions/params'
import { onRequest } from 'firebase-functions/v2/https'
import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js'
import { createService } from './service.js'

initializeApp()
const apiKey=defineSecret('RECALL_ELEVENLABS_API_KEY')
const access=defineSecret('RECALL_SCRIBE_UIDS')
const handler=createService({
  verify:token=>getAuth().verifyIdToken(token,true),
  allowed:uid=>!!apiKey.value()?.trim()&&access.value().split(',').some(v=>v.trim()===uid),
  convert:(request,options)=>new ElevenLabsClient({apiKey:apiKey.value()}).speechToText.convert(request,options)
})
export const recallScribe=onRequest({
  region:'us-central1',maxInstances:1,concurrency:8,timeoutSeconds:55,
  cors:['https://recall-806ea.web.app','https://recall-806ea.firebaseapp.com'],
  secrets:[apiKey,access]
},handler)
