export type ServerStatus = "checking" | "online" | "degraded" | "unreachable";
export function classifyHealth(status:number,body:unknown):ServerStatus {
  const valid=typeof body==="object"&&body!==null&&"status" in body;
  if(status===200&&valid&&body.status==="healthy")return "online";
  if(status===503&&valid&&body.status==="unhealthy")return "degraded";
  // A proxy error or a captive portal is not proof that Nook answered.
  return "unreachable";
}
