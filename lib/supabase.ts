import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY! // Use service role for backend operations
const BUCKET = process.env.SUPABASE_BUCKET!

export const supabase = createClient(supabaseUrl, supabaseKey)

export async function getPresignedUploadUrl(key: string, contentType = 'application/octet-stream') {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(key)
  
  if (error) {
    throw new Error(error.message)
  }
  
  return data.signedUrl
}

export async function getPresignedDownloadUrl(key: string) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(key, 3600) // 1 hour
  
  if (error) {
    throw new Error(error.message)
  }
  
  return data.signedUrl
}

export function getPublicUrl(key: string) {
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(key)
  return data.publicUrl
}
