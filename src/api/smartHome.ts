import { apiRequest } from "@/api/client";

export interface AirflowPosition { entityId:string; position:string|null; positions:string[]; available:boolean }
export interface SmartClimate {
  entityId: string; name: string; state: string; approved: boolean; available: boolean;
  currentTemperature: number | null; targetTemperature: number | null;
  minTemperature: number | null; maxTemperature: number | null; temperatureStep: number | null;
  temperatureUnit: string | null; hvacModes: string[]; fanMode: string | null; fanModes: string[];
  hvacAction: string | null; supportsTemperature: boolean;
  verticalAirflow?: AirflowPosition | null; horizontalAirflow?: AirflowPosition | null;
  swingMode?: string | null; swingModes?: string[];
  swingHorizontalMode?: string | null; swingHorizontalModes?: string[];
}
export interface SmartHomeSnapshot { configured: boolean; devices: SmartClimate[] }
export type ClimateCommand = {action:"hvac_mode"|"fan_mode"|"swing_mode"|"swing_horizontal_mode"|"airflow_vertical"|"airflow_horizontal";mode:string} | {action:"temperature";temperature:number};
export const getSmartHome = (signal?:AbortSignal) => apiRequest<SmartHomeSnapshot>("/api/smart-home/devices",{cache:"no-store",signal});
export const sendClimateCommand = (id:string,command:ClimateCommand) =>
  apiRequest<SmartClimate>("/api/smart-home/devices/"+encodeURIComponent(id)+"/command",{
    method:"POST",headers:{"X-Nook-Smart-Home":"1"},body:JSON.stringify(command)
  });
