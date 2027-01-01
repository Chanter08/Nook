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
export interface SmartTelevision {
  entityId:string; name:string; state:string; approved:boolean; available:boolean;
  source:string|null; sources:string[]; volume:number|null; muted:boolean|null;
  supportsVolume:boolean; supportsSources:boolean;
  androidRemote?:{entityId:string;state:string;available:boolean}|null;
}
export interface HdmiInputPreference {source:string;label:string;icon:string}
export interface SmartSyncBox {
  entityId:string; name:string; approved:boolean; sourceAvailable:boolean; source:string|null;
  sources:string[]; powerEntityId:string|null; powerState:string|null; powerAvailable:boolean;
  inputPreferences?:HdmiInputPreference[]; inputPreferencesUnavailable?:boolean;
}
export interface SmartHomeSnapshot { configured: boolean; devices: SmartClimate[]; televisions?: SmartTelevision[]; syncBoxes?: SmartSyncBox[] }
export const saveHdmiInputs=(id:string,input:HdmiInputPreference[])=>
  apiRequest<HdmiInputPreference[]>("/api/smart-home/sync-boxes/"+encodeURIComponent(id)+"/inputs",{
    method:"PUT",headers:{"X-Nook-Smart-Home":"1"},body:JSON.stringify(input)
  });
export type SyncBoxCommand = {action:"source";value:string}|{action:"turn_on"|"turn_off"};
export const sendSyncBoxCommand=(id:string,command:SyncBoxCommand)=>
  apiRequest<void>("/api/smart-home/sync-boxes/"+encodeURIComponent(id)+"/command",{
    method:"POST",headers:{"X-Nook-Smart-Home":"1"},body:JSON.stringify(command)
  });
export type TelevisionCommand = {action:"button"|"source"|"android_button";value:string}|{action:"turn_on"|"turn_off"}|{action:"volume";volume:number};
export const sendTelevisionCommand=(id:string,command:TelevisionCommand,signal?:AbortSignal)=>
  apiRequest<void>("/api/smart-home/televisions/"+encodeURIComponent(id)+"/command",{
    method:"POST",signal,headers:{"X-Nook-Smart-Home":"1"},body:JSON.stringify(command)
  });
export type ClimateCommand = {action:"hvac_mode"|"fan_mode"|"swing_mode"|"swing_horizontal_mode"|"airflow_vertical"|"airflow_horizontal";mode:string} | {action:"temperature";temperature:number};
export const getSmartHome = (signal?:AbortSignal) => apiRequest<SmartHomeSnapshot>("/api/smart-home/devices",{cache:"no-store",signal});
export const sendClimateCommand = (id:string,command:ClimateCommand) =>
  apiRequest<SmartClimate>("/api/smart-home/devices/"+encodeURIComponent(id)+"/command",{
    method:"POST",headers:{"X-Nook-Smart-Home":"1"},body:JSON.stringify(command)
  });

export const reloadClimateIntegration=(id:string)=>apiRequest<void>("/api/smart-home/devices/"+encodeURIComponent(id)+"/reload",{
  method:"POST",headers:{"X-Nook-Smart-Home":"1"}
});
