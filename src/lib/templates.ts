import type { Workload } from "./estimate";

export const templates: Record<string, Workload> = {
  "College ERP": {
    users: 800, storageGB: 120, dataOutGB: 80,
    osControl: false, campusData: false, vmSize: "medium",
    traffic: [32,24,22,18,26,40,84,146,275,390,420,355,260,225,285,335,308,220,158,132,100,82,64,42],
  },
  "Food Delivery": {
    users: 2500, storageGB: 250, dataOutGB: 600,
    osControl: false, campusData: false, vmSize: "small",
    traffic: [56,24,12,10,15,26,42,86,136,110,156,330,600,655,380,201,135,180,400,730,805,650,360,155],
  },
  "Research Lab": {
    users: 120, storageGB: 2000, dataOutGB: 300,
    osControl: true, campusData: true, vmSize: "large",
    traffic: [270,286,300,285,275,298,290,280,345,375,434,467,495,490,435,481,422,440,385,355,375,349,295,280],
  },
  "Small Team": {
    users: 10, storageGB: 20, dataOutGB: 15,
    osControl: false, campusData: false, vmSize: "small",
    traffic: [0,0,0,0,0,1,1,3,7,10,13,12,6,7,9,15,11,7,3,1,0,0,0,0],
  },
};
