/** In-memory fixed-window limiter shared by every API route. */
export function createRateLimiter({limit=10,windowMs=60_000,now=Date.now,keyFromRequest=req=>req.ip||'unknown'}={}){
 const buckets=new Map();
 return function rateLimit(req,res,next){
  const current=now(),key=keyFromRequest(req);let bucket=buckets.get(key);
  if(!bucket||current-bucket.start>=windowMs)bucket={start:current,count:0};
  bucket.count++;buckets.set(key,bucket);
  if(bucket.count>limit)return res.status(429).json({error:'Rate limit exceeded. Try again in a minute.'});
  // Expired keys are removed periodically to bound memory under changing client IPs.
  if(buckets.size>1000)for(const [client,entry] of buckets)if(current-entry.start>=windowMs)buckets.delete(client);
  next();
 };
}
