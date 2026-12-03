// Majors and the fields that follow from each one.
// Each field has a pattern that is matched against a posting's title, company and summary,
// so new jobs from the daily feed are sorted without any manual tagging.
window.CONQUER_TAX = (() => {
  const F = (name, blurb, re) => ({ name, blurb, re });

  // Shared fields many majors can pick from.
  const SEMIS = F("Semiconductors & chips", "Fabs, chip design, test", /semiconductor|chip|wafer|\bfab\b|asic|fpga|silicon|vlsi|lithograph/);
  const ENERGY = F("Energy & utilities", "Power, oil and gas, renewables", /energy|utility|utilities|power plant|grid|electric power|\boil\b|\bgas\b|petrol|refin|solar|\bwind\b|nuclear|pipeline|substation/);
  const AERO = F("Aerospace & defense", "Aircraft, space, defense", /aero|aircraft|aviation|space|satellite|rocket|missile|defense|avionic|flight|propulsion|blue origin|lockheed|northrop|raytheon|rtx|boeing|honeywell aerospace|general dynamics|caci|parsons/);
  const AUTO = F("Automotive & EVs", "Cars, trucks, batteries", /automotive|vehicle|\bev\b|electric vehicle|battery|powertrain|chassis|tesla|rivian|\bford\b|\bgm\b|general motors|stellantis|toyota|paccar|oshkosh|yazaki|bosch/);
  const MOTOR = F("Motorsports", "Race teams, engine shops", /motorsport|racing|race team|speedway|nascar|indycar|formula 1|\bf1\b/);
  const ROBOT = F("Robotics & automation", "Robots, controls, autonomy", /robot|automation|autonom|mechatronic|controls|computer vision|\bplc\b/);
  const MFG = F("Manufacturing & quality", "Plants, process, quality", /manufactur|production|\bplant\b|quality|process engineer|assembly|\blean\b|six sigma|reliability/);
  const MEDDEV = F("Medical devices", "Implants, instruments, diagnostics", /medical device|medtech|\bimplants?\b|catheter|stent|orthopedic|surgical|diagnostic|medtronic|stryker|boston scientific|philips|steris|coloplast|abbott|baxter|\bbd\b|becton|zimmer|intuitive|edwards/);
  const PHARMA = F("Pharma & biotech", "Drugs, biologics, cell therapy", /pharma|biotech|biologic|drug|therapeut|vaccine|viral vector|cell therapy|\bgene\b|cmc|genentech|vertex|sanofi|abbvie|alexion|pfizer|merck|amgen|lilly|bristol|regeneron|biogen|arcus/);
  const CONSTR = F("Construction", "Building sites, project engineering", /construction|field engineer|project engineer|contractor|builder|homebuilding|kiewit|turner|balfour|big d|skanska/);
  const WATER = F("Water & environment", "Water, wastewater, remediation", /water|wastewater|stormwater|environmental|remediation|hydro|sustainab|climate/);
  const SOFTWARE = F("Software engineering", "Apps, backend, full stack", /software|developer|full ?stack|backend|front ?end|\bweb\b|mobile app|\bios\b|android|devops|cloud|platform engineer/);
  const AI = F("AI & machine learning", "Models, ML engineering", /\bai\b|artificial intelligence|machine learning|\bml\b|deep learning|\bllm\b|\bnlp\b|computer vision|student researcher/);
  const DATA = F("Data science & analytics", "Analysis, dashboards, stats", /data|analytics|analyst|statistic|\bbi\b|business intelligence|insight/);
  const RESEARCH = F("Research labs", "University and national labs", /research|laborator|\blab\b|institute|national lab|undergraduate program|reu|super\b|ucar/);
  const FIN = F("Finance & insurance", "Quant, risk, actuarial", /financ|bank|insurance|actuar|risk|\bquant\b|quantitative|trading|credit union|capital|investment/);
  const CLINIC = F("Hospitals & clinical care", "Patient care, nursing units", /hospitals?\b|patient|nurse|nursing|health system|medical center|children's|clinic\b|clinics/);

  const majors = [
    // ---- Engineering ----
    { name: "Mechanical Engineering", short: "Mechanical", blurb: "Design, CAD, machines", group: "Engineering",
      re: /mechanical|design engineer|product engineer|test engineer|thermal|hvac|manufactur|vehicle|reliability|\bcad\b/,
      fields: [MOTOR, AUTO, AERO, ROBOT, MFG, ENERGY, F("HVAC & buildings", "Building systems, MEP", /hvac|\bmep\b|mechanical, electrical|building systems|plumbing|facilit/), MEDDEV, F("Consumer products", "Things people buy", /consumer|product development|procter|crocs|toro|appliance|footwear/)],
      extras: [["Formula SAE / Baja", "Student race car team"], ["Robotics club", "Competitions, builds"], ["CAD (SolidWorks etc.)", "3D modeling"], ["Machine shop", "Mills, lathes, welding"], ["Research lab", "Undergrad research"]] },
    { name: "Electrical Engineering", short: "Electrical", blurb: "Circuits, power, signals", group: "Engineering",
      re: /electrical|electronic|power|controls|embedded|hardware|\brf\b|signal|substation|grid|instrument/,
      fields: [ENERGY, SEMIS, AERO, AUTO, ROBOT, F("Power grid & utilities", "Substations, transmission", /substation|transmission|distribution|grid|utility|utilities|electric power|aep|national grid|eversource/), F("Test & instruments", "Measurement, validation", /test|validation|instrument|tektronix|keysight|measurement/), F("Telecom & RF", "Wireless, antennas, 5G", /telecom|wireless|\brf\b|antenna|5g|t-mobile|verizon|at&t|satellite/)],
      extras: [["Robotics club", "Competitions, builds"], ["Solar car / EV team", "Student vehicle team"], ["PCB design", "Altium, KiCad"], ["Coding (Python, C)", "Scripts, firmware"], ["Ham radio / RF", "Antennas, radios"]] },
    { name: "Computer Engineering", short: "Computer Eng.", blurb: "Hardware meets software", group: "Engineering",
      re: /computer engineer|embedded|firmware|hardware|fpga|asic|software|electrical or computer/,
      fields: [SEMIS, F("Embedded & firmware", "Code on devices", /embedded|firmware|microcontroller|rtos|iot|hardware test/), SOFTWARE, ROBOT, AI, AERO, AUTO],
      extras: [["Robotics club", "Competitions, builds"], ["Hackathons", "Build weekends"], ["PCB design", "Altium, KiCad"], ["Coding (C, Python)", "Projects"], ["Research lab", "Undergrad research"]] },
    { name: "Biomedical Engineering", short: "Biomedical", blurb: "Devices, tissue, imaging", group: "Engineering",
      re: /biomedical|bioengineer|medical device|r&d|biomechanic|tissue|imaging|clinical|\bimplants?\b|biomaterial/,
      fields: [MEDDEV, PHARMA, F("Biomaterials & tissue", "Scaffolds, regenerative", /biomaterial|tissue|regenerat|scaffold|polymer|cell engineering/), F("Medical imaging", "MRI, ultrasound, CT", /imaging|\bmri\b|ultrasound|x-ray|\bct\b|radiolog|optic/), F("Biomechanics & prosthetics", "Movement, implants, rehab", /biomechanic|prosthe|orthotic|orthopedic|rehab|gait|wearable/), F("Clinical & hospital engineering", "Equipment in hospitals", /clinical|hospitals?\b|healthcare technology|biomed tech|patient/), F("Regulatory & quality", "FDA, validation", /regulatory|quality|validation|compliance|fda|design control/), RESEARCH],
      extras: [["Research lab", "Undergrad research"], ["Clinical shadowing", "Hospital or clinic"], ["CAD (SolidWorks etc.)", "3D modeling"], ["MATLAB / Python", "Analysis code"], ["BMES / design team", "Student chapter"]] },
    { name: "Chemical Engineering", short: "Chemical", blurb: "Processes, plants, materials", group: "Engineering",
      re: /chemical|process|refin|\bplant\b|reactor|cmc|drug substance|petro|polymer|cell engineering/,
      fields: [ENERGY, PHARMA, SEMIS, F("Chemicals & plastics", "Plants, polymers, coatings", /chemical|polymer|plastic|coating|adhesive|henkel|\bdow\b|basf|eastman|ascend|celanese/), F("Food & consumer goods", "Food, household products", /food|beverage|consumer|cargill|procter|kraft|pepsi|shamrock/), F("Batteries & materials", "Cells, materials", /battery|cell engineering|lithium|materials|magnet/), WATER],
      extras: [["Research lab", "Undergrad research"], ["AIChE / Chem-E-Car", "Student chapter"], ["Lab techniques", "Wet lab experience"], ["MATLAB / Python", "Analysis code"], ["Plant or field work", "Hands-on job"]] },
    { name: "Civil Engineering", short: "Civil", blurb: "Roads, bridges, water", group: "Engineering",
      re: /civil|structural|geotech|roadway|transport|survey|\bsite\b|water resources|construction|traffic|bridge|\bland\b/,
      fields: [F("Structural", "Buildings, bridges", /structural|bridge|building design/), F("Transportation", "Roads, transit, airports", /transport|roadway|highway|traffic|transit|airport|aviation|rail/), F("Geotechnical", "Soils, foundations", /geotech|soil|foundation/), WATER, CONSTR, F("Land development", "Sites, community plans", /\bland\b|\bsite\b|community development|survey|subdivision|municipal|city of/)],
      extras: [["Concrete canoe / steel bridge", "ASCE competitions"], ["AutoCAD / Civil 3D", "Drafting"], ["Surveying", "Field measurements"], ["Construction job", "Hands-on work"], ["EIT / FE prep", "Licensing path"]] },
    { name: "Environmental Engineering", short: "Environmental", blurb: "Water, air, sustainability", group: "Engineering",
      re: /environmental|water|wastewater|stormwater|air quality|remediation|sustainab|ehs|health & safety|industrial hygiene/,
      fields: [WATER, F("Environmental health & safety", "EHS in plants", /ehs|health & safety|safety|industrial hygiene|occupational/), F("Climate & sustainability", "Emissions, ESG", /climate|sustainab|emission|carbon|\besg\b|renewable/), ENERGY, F("Air quality", "Permits, monitoring", /air quality|air permit|emission|atmospher/)],
      extras: [["Research lab", "Undergrad research"], ["Engineers Without Borders", "Projects abroad"], ["GIS", "Mapping"], ["Field sampling", "Water/soil work"], ["Sustainability club", "Campus groups"]] },
    { name: "Aerospace Engineering", short: "Aerospace", blurb: "Aircraft, space, propulsion", group: "Engineering",
      re: /aero|aircraft|aviation|avionic|propulsion|flight|space|satellite|rocket|structures|systems engineer/,
      fields: [AERO, F("Space & launch", "Rockets, satellites", /space|launch|rocket|satellite|orbit|blue origin|spacex/), F("Commercial aviation", "Airlines, aircraft", /airline|aviation|aircraft|airport|faa/), F("Propulsion", "Engines, combustion", /propulsion|\bengines?\b|turbine|combustion/), AUTO, ROBOT],
      extras: [["Rocketry / design-build-fly", "Student team"], ["CAD (CATIA, NX)", "3D modeling"], ["MATLAB / Python", "Analysis code"], ["Pilot / drone license", "Flying"], ["Research lab", "Undergrad research"]] },
    { name: "Industrial & Systems Engineering", short: "Industrial", blurb: "Plants, supply chain, ops", group: "Engineering",
      re: /industrial|systems engineer|supply chain|operations|logistic|process|\blean\b|manufactur|program management|performance excellence/,
      fields: [MFG, F("Supply chain & logistics", "Warehouses, shipping", /supply chain|logistic|warehouse|distribution|last mile|\bups\b|ryder|fedex|amazon|kroger/), F("Healthcare operations", "Hospital systems", /healthcare|hospitals?\b|health system|patient/), F("Consulting & program management", "Projects, process change", /consult|program management|project management|transformation|excellence/), AUTO, AERO, DATA],
      extras: [["Six Sigma / lean", "Certification"], ["Excel / SQL", "Data tools"], ["Case competitions", "Business cases"], ["Research lab", "Undergrad research"], ["Hands-on job", "Plants, warehouses"]] },
    { name: "Materials Science & Engineering", short: "Materials", blurb: "Metals, polymers, chips", group: "Engineering",
      re: /material|metallurg|polymer|ceramic|composite|coating|magnet|steel|alloy|product engineer/,
      fields: [SEMIS, F("Metals & manufacturing", "Steel, alloys, castings", /metal|steel|alloy|casting|forging|weld|ati\b|nucor/), F("Batteries & energy materials", "Cells, magnets", /battery|cell|magnet|niron|lithium|energy storage/), F("Polymers & composites", "Plastics, fibers", /polymer|composite|plastic|fiber|resin/), MEDDEV, AERO],
      extras: [["Research lab", "Undergrad research"], ["Material Advantage club", "Student chapter"], ["Lab techniques (SEM, XRD)", "Characterization"], ["MATLAB / Python", "Analysis code"]] },
    { name: "Nuclear Engineering", short: "Nuclear", blurb: "Reactors, radiation", group: "Engineering",
      re: /nuclear|reactor|radiation|fuel|westinghouse/,
      fields: [F("Nuclear power", "Plants, reactors", /nuclear|reactor|westinghouse|constellation|duke|bwxt/), F("National labs", "DOE research", /national lab|oak ridge|sandia|los alamos|argonne|idaho/), F("Medical physics", "Radiation therapy, imaging", /radiat|nuclear pharmacy|imaging|oncology/), ENERGY, AERO],
      extras: [["Research lab", "Undergrad research"], ["ANS chapter", "Student group"], ["MATLAB / Python", "Analysis code"], ["Security clearance ready", "U.S. citizen"]] },
    { name: "Petroleum Engineering", short: "Petroleum", blurb: "Drilling, reservoirs", group: "Engineering",
      re: /petroleum|drilling|reservoir|completion|production engineer|\boil\b|\bgas\b|\bwells?\b|pipeline/,
      fields: [ENERGY, F("Drilling & completions", "Rigs, wells", /drilling|completion|\bwells?\b|\brig\b|nabors|halliburton|slb|baker hughes/), F("Pipelines & midstream", "Moving oil and gas", /pipeline|midstream|energy transfer|kinder|enterprise products/), F("Carbon capture & geothermal", "New energy", /carbon capture|\bccs\b|geothermal|hydrogen/)],
      extras: [["SPE chapter", "Student group"], ["Field work", "Rig or plant experience"], ["Python / Excel", "Data tools"], ["Research lab", "Undergrad research"]] },
    // ---- Computing & data ----
    { name: "Computer Science", short: "Computer Science", blurb: "Software, AI, systems", group: "Computing & data",
      re: /software|developer|full ?stack|backend|data|\bai\b|machine learning|computer|cloud|security|\bit\b|web|platform|compiler|information technology/,
      fields: [SOFTWARE, AI, DATA, F("Cybersecurity", "Security, threat analysis", /security|cyber|threat|\bsoc\b|vulnerab/), F("Cloud & infrastructure", "Servers, DevOps", /cloud|infrastructure|devops|\bsre\b|platform|network/), F("Games & graphics", "Games, 3D, UX", /game|graphics|unity|unreal|\bux\b|\bui\b|design/), FIN, F("Health tech", "Software for healthcare", /health|clinical|medical|optum|epic|cerner/)],
      extras: [["Hackathons", "Build weekends"], ["Side projects / GitHub", "Things you built"], ["Competitive programming", "LeetCode, ICPC"], ["Research lab", "Undergrad research"], ["Teaching assistant", "CS course TA"]] },
    { name: "Data Science / Statistics", short: "Data / Stats", blurb: "Analysis, models, stats", group: "Computing & data",
      re: /data|analytic|analyst|statistic|machine learning|\bai\b|insight|research analyst|\bquant\b|quantitative/,
      fields: [DATA, AI, FIN, F("Health data", "Clinical, public health data", /health|clinical|epidemiolog|medical|optum/), F("Sports analytics", "Teams, performance", /sport|baseball|athlete|performance/), RESEARCH, F("Business & product analytics", "Growth, product", /product|marketing|business|operations|supply/)],
      extras: [["Kaggle / projects", "Things you built"], ["SQL / Python / R", "Tools"], ["Research lab", "Undergrad research"], ["Case competitions", "Data challenges"]] },
    { name: "Mathematics", short: "Math", blurb: "Proofs, models, quant", group: "Computing & data",
      re: /math|\bquant\b|quantitative|actuar|statistic|model|analyst|data|research|cryptograph/,
      fields: [FIN, DATA, AI, F("Actuarial", "Insurance risk", /actuar|insurance|risk/), RESEARCH, F("Defense & cryptography", "NSA, labs", /crypt|defense|intelligence|\bnsa\b|national lab/)],
      extras: [["Math competitions", "Putnam, etc."], ["Python / R", "Tools"], ["Actuarial exams", "P/FM progress"], ["Research (REU)", "Summer research"], ["Tutoring", "Teaching math"]] },
    // ---- Sciences ----
    { name: "Physics", short: "Physics", blurb: "Lasers, labs, modeling", group: "Sciences",
      re: /physic|optic|laser|photon|quantum|research|\blab\b|laborator|radiat|atmospher|instrument/,
      fields: [RESEARCH, SEMIS, F("Optics & photonics", "Lasers, imaging", /optic|laser|photon|imaging/), F("Quantum", "Quantum computing", /quantum/), AERO, ENERGY, F("Medical physics", "Radiation, imaging", /radiat|medical physics|imaging|oncology/)],
      extras: [["Research (REU)", "Summer research"], ["Python / MATLAB", "Analysis code"], ["Astronomy club", "Observing"], ["Lab techniques", "Hands-on lab"]] },
    { name: "Chemistry", short: "Chemistry", blurb: "Labs, analysis, synthesis", group: "Sciences",
      re: /chemist|chemical|analytical|synthes|\blab\b|laborator|formulation|process chemistry|\bqc\b|quality control/,
      fields: [PHARMA, F("Analytical & QC labs", "Testing, instruments", /analytical|\bqc\b|quality control|testing|xrf|hplc|\blab\b|laborator/), F("Chemicals & materials", "Coatings, polymers", /chemical|polymer|coating|material|adhesive/), F("Environmental testing", "Water, soil, air", /environmental|water|soil|hygiene/), SEMIS, F("Forensics & government labs", "Crime labs, EPA", /forensic|crime lab|\bepa\b|government|federal/)],
      extras: [["Research lab", "Undergrad research"], ["Lab techniques (HPLC, NMR)", "Instruments"], ["ACS chapter", "Student group"], ["Tutoring / TA", "Teaching"]] },
    { name: "Biology / Biochemistry", short: "Biology", blurb: "Life sciences, labs", group: "Sciences",
      re: /biolog|bioch|molecular|\bcell\b|immunolog|protein|genetic|\blab\b|laborator|research|scientist|translational|microbio/,
      fields: [PHARMA, RESEARCH, F("Clinical research", "Trials, study coordination", /clinical research|clinical trial|study coordinator|translational|clinical pharmacology/), F("Genetics & genomics", "Sequencing, gene therapy", /genetic|genomic|sequenc|\bgenes?\b|gene therapy/), F("Ecology & conservation", "Field biology", /ecolog|conservation|wildlife|field|marine|forest/), F("Public health", "Community health", /public health|community health|epidemiolog/), F("Food & agriculture", "Crops, food science", /agricultur|food|crop|plant science|cargill/)],
      extras: [["Research lab", "Undergrad research"], ["Clinical shadowing", "Hospital or clinic"], ["Lab techniques (PCR, cell culture)", "Bench skills"], ["Pre-health club", "Pre-med, pre-PA"], ["Field work", "Outdoor research"]] },
    { name: "Earth & Environmental Science", short: "Geo / Env. Science", blurb: "Geology, climate, GIS", group: "Sciences",
      re: /geolog|geoscien|geophys|environmental|\bgis\b|hydrolog|climate|atmospher|weather|soil|survey|earth science/,
      fields: [ENERGY, WATER, F("Geology & mining", "Rocks, minerals", /geolog|\bmining|mineral|geophys|exploration/), F("Climate & atmosphere", "Weather, climate", /climate|atmospher|weather|meteorolog|ucar|noaa/), F("GIS & mapping", "Maps, remote sensing", /\bgis\b|mapping|survey|remote sensing|geospatial/), F("Environmental health & safety", "EHS in plants", /ehs|health & safety|safety|industrial hygiene/)],
      extras: [["Field camp", "Geology field work"], ["GIS / ArcGIS", "Mapping"], ["Research lab", "Undergrad research"], ["Python / R", "Data tools"]] },
    // ---- Health ----
    { name: "Nursing", short: "Nursing", blurb: "Patient care, clinicals", group: "Health",
      re: /nurs|extern|patient care|hospitals?\b|\brn\b|\bcna\b/,
      fields: [CLINIC, F("Children's hospitals", "Pediatrics", /children|pediatric|kids/), F("Critical care & ER", "ICU, emergency", /\bicu\b|critical care|emergency|\ber\b|trauma/), F("Women's health & labor", "L&D, NICU", /labor and delivery|l&d|women|\bnicu\b|maternal|obstetric/), F("Community & public health", "Clinics, outreach", /community|public health|outreach|school/)],
      extras: [["CNA / patient care tech", "Certification"], ["EMT", "Certification"], ["Hospital volunteering", "Volunteer hours"], ["Spanish", "Language"], ["Student Nurses Association", "Student group"]] },
    { name: "Public Health", short: "Public Health", blurb: "Communities, data, policy", group: "Health",
      re: /public health|health|epidemiolog|community|policy|evaluation|outreach/,
      fields: [F("Public health programs", "Agencies, nonprofits", /public health|health department|community health|nonprofit|association|alliance/), F("Epidemiology & data", "Disease data", /epidemiolog|data|evaluation|analyst|surveillance/), F("Health policy", "Government, advocacy", /policy|government|advocacy|legislat/), CLINIC, F("Environmental & occupational health", "Safety, hygiene", /environmental|occupational|safety|hygiene|ehs/), PHARMA],
      extras: [["Volunteering", "Community work"], ["Excel / R / SAS", "Data tools"], ["Research lab", "Undergrad research"], ["Spanish", "Language"]] },
    { name: "Pre-Med / Health Sciences", short: "Pre-Med / Health", blurb: "Clinical, research, pharmacy", group: "Health",
      re: /clinical|medical|health|patient|hospitals?\b|research|pharmac|scribe|biolog|translational/,
      fields: [CLINIC, F("Clinical research", "Trials, studies", /clinical research|clinical trial|study|translational|clinical pharmacology/), F("Pharmacy", "Retail, hospital, nuclear", /pharmac/), PHARMA, RESEARCH, MEDDEV, F("Physical therapy & sports medicine", "Rehab, athletes", /physical therap|rehab|sports medicine|athletic|kinesiolog|athlete/)],
      extras: [["Clinical shadowing", "Hospital or clinic"], ["EMT / scribe", "Patient care"], ["Research lab", "Undergrad research"], ["Hospital volunteering", "Volunteer hours"], ["Spanish", "Language"]] },
    { name: "Other STEM", short: "Other", blurb: "Type your own keywords", group: "Other",
      re: null, fields: [], extras: [["Research lab", "Undergrad research"], ["Coding (Python etc.)", "Projects"], ["Hands-on job", "Work experience"]] }
  ];

  const years = [
    ["freshman", "First year", "Just getting started"], ["sophomore", "Second year", "A year or so in"],
    ["junior", "Third year", "Core classes"], ["senior", "Fourth year+", "Finishing up"], ["grad", "Grad student", "Master's or PhD"]
  ];
  const common = [["Team sport", "Varsity or club"], ["Leadership role", "Club officer, captain"], ["Part-time job", "Work while in school"],
    ["Spanish", "Language"], ["Mandarin", "Language"], ["German", "Language"], ["French", "Language"]];

  const byName = Object.fromEntries(majors.map(m => [m.name, m]));
  // Old (first beta) answers used combined majors.
  const ALIAS = { "Electrical / Computer Engineering": "Electrical Engineering", "Civil / Structural Engineering": "Civil Engineering",
    "Industrial / Manufacturing Engineering": "Industrial & Systems Engineering", "Business / Other": "Other STEM" };
  const major = n => byName[n] || byName[ALIAS[n]] || null;
  const extrasFor = n => { const m = major(n); const own = m ? m.extras : []; return [...own, ...common.filter(c => !own.some(o => o[0] === c[0]))]; };
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const keywordRe = kw => kw ? new RegExp(escRe(kw.toLowerCase()).replace(/\s+/g, "[\\s-]*"), "i") : null;
  return { majors, years, major, extrasFor, keywordRe, groups: ["Engineering", "Computing & data", "Sciences", "Health", "Other"] };
})();
