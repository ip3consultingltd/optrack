import { channel } from "./model.js";

const url = "https://tender.brac.net/";
export const researched = [
  ["BPD/2026/RFP-3178","Green Skills Opportunity Assessment for BRAC Skills Development Programme","Green skills / TVET / labour markets","2026-11-25","2026-11-11","Unclassified","Find the full RFP by reference; confirm applicant class and map green-transition and TVET references."],
  ["BPD/2026/RFP-3136","Project Learning and Review Report on Combating Human Trafficking and People Smuggling","Evaluation / learning / migration","2026-11-23","2026-11-09","Firm + individual","Read the ToR, confirm trafficking and safeguarding experience, and choose one applicant route."],
  ["BPD/2026/RFP-3046","Workplace GBV and Harassment Prevention: Return on Investment Assessment","Economic appraisal / evaluation / gender","2026-11-24","2026-11-03","Unclassified","Check the full RFP, pre-bid notice and requirements for gender and safeguarding expertise."],
  ["BPD/2026/RFP-3261","Waste Audit and Recycling Sector Mapping in Pabna Municipality","Circular economy / waste / sector research","2026-12-01","2026-11-17","Unclassified","Obtain the RFP and check waste-audit field capacity and environmental specialist requirements."],
].map(([reference,title,sector,date,publication,track,action]) => ({
  id:reference, reference, title, sector, date, publication, track, action, url, channel:channel(url), type:"BRAC consultancy RFP",
  time:"", rawDeadline:date+" at 2:30 PM as displayed by the publisher; time zone not stated in the listing.",
  issuer:"BRAC", location:"Bangladesh", fit:"Conditional", status:"Listed", lastChecked:"2026-11-22",
  evidence:"Publisher listing only", origin:"Official BRAC e-Tender research", requirements:"Pending full RFP and latest addenda review.",
}));

export const deadlineEvidence = {
  "OPP-2026-002": ["2026-11-23","15:00","https://bppa.gov.bd/advertisement-services/details-10719.html"],
  "OPP-2026-003": ["2026-11-30","16:00","https://bppa.gov.bd/advertisement-services/details-10718.html"],
  "OPP-2026-007": ["2026-12-09","17:00","https://bppa.gov.bd/advertisement-services/details-10717.html"],
};

export const playbooks = [
  { title:"Bangladesh consulting", ids:["SRC-001","SRC-002","SRC-004","SRC-051","SRC-052","SRC-054"], query:'Bangladesh ("expression of interest" OR "request for proposal") ("feasibility study" OR "impact evaluation" OR "policy advisory")', detail:"Firm bids and advisory assignments"},
  { title:"Economist & expert roles", ids:["SRC-012","SRC-019","SRC-034","SRC-038","SRC-046","SRC-068"], query:'(Bangladesh OR "South Asia" OR remote) ("development economist" OR "evaluation specialist" OR "climate finance consultant")', detail:"Individual consultancy and specialist recruitment"},
  { title:"Climate & green growth", ids:["SRC-017","SRC-047","SRC-050","SRC-072"], query:'(Bangladesh OR "South Asia") ("climate finance" OR "green skills" OR "investment readiness") (RFP OR consultancy)', detail:"Climate finance, resilience and green skills"},
  { title:"UN services & partnerships", ids:["SRC-032","SRC-037","SRC-042","SRC-045","SRC-073"], query:'Bangladesh (RFP OR CFEI OR consultancy) (evaluation OR WASH OR "capacity building")', detail:"Verify commercial versus CSO eligibility"},
  { title:"Early pipeline & teaming", ids:["SRC-003","SRC-008","SRC-026","SRC-059","SRC-062","SRC-074"], query:'Bangladesh ("procurement plan" OR "market engagement" OR "shortlisted firms") ("technical assistance" OR consulting)', detail:"Non-biddable forecasts and consortium signals"},
];
