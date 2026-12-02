// City coordinates for distance-from-home ranking (approximate city centers).
window.CONQUER_GEO = (() => {
  const C = {
    "houston, tx": [29.760, -95.370], "the woodlands, tx": [30.165, -95.461], "spring, tx": [30.080, -95.417], "conroe, tx": [30.312, -95.456],
    "katy, tx": [29.786, -95.824], "sugar land, tx": [29.620, -95.635], "pasadena, tx": [29.691, -95.209], "baytown, tx": [29.736, -94.977],
    "pearland, tx": [29.564, -95.286], "league city, tx": [29.507, -95.095], "cypress, tx": [29.969, -95.697], "humble, tx": [29.999, -95.262],
    "tomball, tx": [30.097, -95.616], "kingwood, tx": [30.050, -95.185], "stafford, tx": [29.616, -95.557], "la porte, tx": [29.666, -95.019],
    "deer park, tx": [29.705, -95.124], "galveston, tx": [29.301, -94.798], "freeport, tx": [28.954, -95.360], "beaumont, tx": [30.080, -94.127],
    "college station, tx": [30.628, -96.334], "bryan, tx": [30.674, -96.370], "huntsville, tx": [30.724, -95.551], "victoria, tx": [28.805, -97.004],
    "austin, tx": [30.267, -97.743], "round rock, tx": [30.508, -97.679], "san marcos, tx": [29.883, -97.941], "san antonio, tx": [29.424, -98.494],
    "dallas, tx": [32.777, -96.797], "irving, tx": [32.814, -96.949], "plano, tx": [33.020, -96.699], "allen, tx": [33.103, -96.671],
    "grand prairie, tx": [32.746, -96.998], "mansfield, tx": [32.563, -97.142], "westlake, tx": [32.991, -97.195], "fort worth, tx": [32.755, -97.331],
    "arlington, tx": [32.736, -97.108], "frisco, tx": [33.151, -96.824], "richardson, tx": [32.948, -96.730], "waco, tx": [31.549, -97.147],
    "sinton, tx": [28.037, -97.509], "corpus christi, tx": [27.801, -97.396], "el paso, tx": [31.762, -106.485], "lubbock, tx": [33.578, -101.855],
    "fayetteville, ar": [36.062, -94.157], "rogers, ar": [36.332, -94.118], "bentonville, ar": [36.372, -94.209], "springdale, ar": [36.187, -94.129],
    "lowell, ar": [36.255, -94.131], "fort smith, ar": [35.386, -94.398], "little rock, ar": [34.746, -92.290], "little rock afb, ar": [34.917, -92.150],
    "camden, ar": [33.585, -92.834], "conway, ar": [35.089, -92.442], "jonesboro, ar": [35.842, -90.704],
    "shreveport, la": [32.525, -93.750], "lake charles, la": [30.226, -93.217], "baton rouge, la": [30.452, -91.187],
    "new orleans, la": [29.951, -90.072], "oklahoma city, ok": [35.468, -97.516], "tulsa, ok": [36.154, -95.993], "norman, ok": [35.223, -97.439],
    "charlotte, nc": [35.227, -80.843], "concord, nc": [35.409, -80.580], "cornelius, nc": [35.487, -80.860], "mooresville, nc": [35.585, -80.810],
    "huntersville, nc": [35.411, -80.843], "statesville, nc": [35.783, -80.887], "welcome, nc": [35.903, -80.257], "raleigh, nc": [35.780, -78.639],
    "durham, nc": [35.994, -78.899], "greensboro, nc": [36.073, -79.792],
    "detroit, mi": [42.331, -83.046], "auburn hills, mi": [42.687, -83.234], "troy, mi": [42.606, -83.150], "novi, mi": [42.481, -83.476],
    "plymouth, mi": [42.371, -83.470], "port huron, mi": [42.971, -82.425], "shelby charter township, mi": [42.671, -83.033],
    "superior township, mi": [42.287, -83.645], "new baltimore, mi": [42.681, -82.737], "dearborn, mi": [42.322, -83.176], "warren, mi": [42.514, -83.015],
    "ann arbor, mi": [42.281, -83.743], "grand rapids, mi": [42.963, -85.668], "lansing, mi": [42.733, -84.555],
    "indianapolis, in": [39.768, -86.158], "speedway, in": [39.802, -86.267], "west lafayette, in": [40.426, -86.908], "salem, il": [38.627, -88.946],
    "chicago, il": [41.878, -87.630], "champaign, il": [40.116, -88.243], "columbus, ms": [33.496, -88.427], "greer, sc": [34.939, -82.227],
    "greenville, sc": [34.853, -82.394], "columbia, sc": [34.000, -81.035], "hampton, ga": [33.387, -84.283], "atlanta, ga": [33.749, -84.388],
    "inglewood, ca": [33.962, -118.353], "los angeles, ca": [34.052, -118.244], "san diego, ca": [32.716, -117.161], "san francisco, ca": [37.775, -122.419],
    "san jose, ca": [37.338, -121.886], "irvine, ca": [33.684, -117.826], "sacramento, ca": [38.582, -121.494],
    "kirkland, wa": [47.681, -122.209], "tacoma, wa": [47.253, -122.444], "seattle, wa": [47.606, -122.332], "portland, or": [45.515, -122.679],
    "loudon, nh": [43.286, -71.467], "boston, ma": [42.360, -71.059], "new york, ny": [40.713, -74.006], "philadelphia, pa": [39.953, -75.165],
    "pittsburgh, pa": [40.441, -79.996], "carlisle, pa": [40.201, -77.189], "washington, dc": [38.907, -77.037], "baltimore, md": [39.290, -76.612],
    "baxter, mn": [46.343, -94.287], "minneapolis, mn": [44.978, -93.265], "columbus, oh": [39.961, -82.999], "cleveland, oh": [41.499, -81.694],
    "cincinnati, oh": [39.103, -84.512], "nashville, tn": [36.163, -86.781], "knoxville, tn": [35.961, -83.921], "memphis, tn": [35.150, -90.049],
    "huntsville, al": [34.730, -86.586], "birmingham, al": [33.519, -86.810], "orlando, fl": [28.538, -81.379], "miami, fl": [25.762, -80.192],
    "tampa, fl": [27.951, -82.457], "denver, co": [39.739, -104.990], "boulder, co": [40.015, -105.271], "phoenix, az": [33.448, -112.074],
    "tucson, az": [32.222, -110.975], "salt lake city, ut": [40.761, -111.891], "las vegas, nv": [36.170, -115.140], "kansas city, mo": [39.100, -94.579],
    "st. louis, mo": [38.627, -90.199], "omaha, ne": [41.257, -95.935], "milwaukee, wi": [43.039, -87.906], "madison, wi": [43.073, -89.401],
    "richmond, va": [37.541, -77.436], "blacksburg, va": [37.230, -80.414], "albuquerque, nm": [35.084, -106.650]
  };
  const ST = { texas: "tx", arkansas: "ar", louisiana: "la", oklahoma: "ok", "north carolina": "nc", "south carolina": "sc", michigan: "mi",
    indiana: "in", illinois: "il", mississippi: "ms", georgia: "ga", california: "ca", washington: "wa", "new hampshire": "nh",
    pennsylvania: "pa", minnesota: "mn", ohio: "oh", tennessee: "tn", alabama: "al", florida: "fl", virginia: "va", oregon: "or",
    massachusetts: "ma", "new york": "ny", maryland: "md", colorado: "co", arizona: "az", utah: "ut", nevada: "nv", missouri: "mo",
    nebraska: "ne", wisconsin: "wi", "new mexico": "nm", kansas: "ks", iowa: "ia", kentucky: "ky" };
  const STATE_CENTER = { tx: [31.0, -99.0], ar: [34.9, -92.4], la: [31.0, -92.0], ok: [35.5, -97.5], nc: [35.5, -79.4], sc: [33.9, -80.9],
    mi: [43.3, -84.5], in: [39.9, -86.3], il: [40.0, -89.2], ms: [32.7, -89.7], ga: [32.7, -83.4], ca: [36.8, -119.4], wa: [47.4, -120.5],
    nh: [43.7, -71.6], pa: [40.9, -77.8], mn: [46.3, -94.3], oh: [40.4, -82.8], tn: [35.9, -86.4], al: [32.8, -86.8], fl: [28.6, -82.4], va: [37.5, -78.9],
    or: [44.0, -120.5], ma: [42.3, -71.8], ny: [42.9, -75.5], md: [39.0, -76.8], co: [39.0, -105.5], az: [34.2, -111.7], ut: [39.3, -111.7],
    nv: [39.3, -116.6], mo: [38.4, -92.5], ne: [41.5, -99.8], wi: [44.6, -89.9], nm: [34.4, -106.1], ks: [38.5, -98.4], ia: [42.0, -93.5],
    ky: [37.5, -85.3], dc: [38.907, -77.037] };
  // More cities from the nationwide feed, and every state's center as a fallback.
  Object.assign(C, { "apopka, fl": [28.68, -81.51], "bala-cynwyd, pa": [40.01, -75.23], "beaverton, or": [45.49, -122.80], "bellevue, wa": [47.61, -122.20],
    "bloomington, mn": [44.84, -93.30], "broomfield, co": [39.92, -105.09], "cambridge, ma": [42.37, -71.11], "canton, mi": [42.31, -83.48], "cary, nc": [35.79, -78.78],
    "chelmsford, ma": [42.60, -71.37], "colmar, pa": [40.27, -75.25], "cranberry township, pa": [40.68, -80.11], "delaware, oh": [40.30, -83.07],
    "east farmingdale, ny": [40.73, -73.42], "eden prairie, mn": [44.85, -93.47], "edina, mn": [44.89, -93.35], "edison, nj": [40.52, -74.41], "elkridge, md": [39.21, -76.71],
    "evanston, il": [42.05, -87.69], "fairfax, va": [38.85, -77.31], "falls church, va": [38.88, -77.17], "foster city, ca": [37.56, -122.27], "fremont, ca": [37.55, -121.99],
    "greenfield, in": [39.79, -85.77], "greenwood village, co": [39.62, -104.95], "hayward, ca": [37.67, -122.08], "herndon, va": [38.97, -77.39], "irwindale, ca": [34.11, -117.94],
    "jersey city, nj": [40.73, -74.08], "la grange, il": [41.81, -87.87], "la jolla, ca": [32.84, -117.27], "lisle, il": [41.80, -88.07], "lone tree, co": [39.55, -104.89],
    "long beach, ca": [33.77, -118.19], "madison heights, mi": [42.49, -83.11], "merrillville, in": [41.48, -87.33], "moon township, pa": [40.52, -80.21], "moorestown, nj": [39.97, -74.95],
    "morgan, ut": [41.04, -111.68], "natrona heights, pa": [40.62, -79.72], "palo alto, ca": [37.44, -122.14], "pasadena, ca": [34.15, -118.14], "plymouth, mn": [45.01, -93.46],
    "princeton, nj": [40.36, -74.66], "redmond, wa": [47.67, -122.12], "rosemont, il": [41.99, -87.87], "rosemount, mn": [44.74, -93.13], "shakopee, mn": [44.80, -93.53],
    "somerset, nj": [40.50, -74.49], "somerville, ma": [42.39, -71.10], "south san francisco, ca": [37.65, -122.41], "springfield, va": [38.79, -77.19], "sterling, va": [39.01, -77.43],
    "swedesboro, nj": [39.75, -75.31], "tempe, az": [33.43, -111.94], "valencia, pa": [40.68, -79.99], "vienna, va": [38.90, -77.27], "waltham, ma": [42.38, -71.24],
    "washington, pa": [40.17, -80.25], "westerville, oh": [40.13, -82.93], "westminster, co": [39.84, -105.04], "westville, nj": [39.87, -75.13], "westwood, ma": [42.21, -71.22],
    "white bear township, mn": [45.09, -93.01], "willowbrook, il": [41.77, -87.94] });
  const ALL_STATES = { nj: [40.1, -74.5], ct: [41.6, -72.7], ri: [41.7, -71.5], de: [39.0, -75.5], wv: [38.6, -80.6], vt: [44.0, -72.7], me: [45.3, -69.2],
    sc: [33.8, -80.9], ga: [32.7, -83.4], ms: [32.7, -89.7], la: [31.1, -92.0], ok: [35.5, -97.5], in: [39.9, -86.3], il: [40.0, -89.2], mi: [43.6, -84.7],
    wa: [47.4, -120.5], ca: [37.2, -119.5], id: [44.1, -114.7], mt: [47.0, -109.6], wy: [43.0, -107.5], nd: [47.5, -100.5], sd: [44.4, -100.2], ak: [61.2, -149.9],
    hi: [21.3, -157.8], tx: [31.0, -97.6], nc: [35.6, -79.4], ar: [34.9, -92.4] };
  Object.keys(ALL_STATES).forEach(k => { if (!STATE_CENTER[k]) STATE_CENTER[k] = ALL_STATES[k]; });
  function norm(loc) {
    let s = String(loc || "").toLowerCase().replace(/\(remote\)|\(hybrid\)/g, "").replace(/\s+/g, " ").trim();
    const m = s.match(/^(.*?),\s*([a-z .]+)$/);
    if (!m) return { key: s, st: ST[s] || (s.length === 2 ? s : null) };
    let st = m[2].trim(); st = ST[st] || st;
    return { key: `${m[1].trim()}, ${st}`, st };
  }
  function coords(loc) {
    const n = norm(loc);
    if (C[n.key]) return { ll: C[n.key], exact: true };
    if (/little rock air force base/.test(n.key)) return { ll: C["little rock afb, ar"], exact: true };
    if (n.st && STATE_CENTER[n.st]) return { ll: STATE_CENTER[n.st], exact: false };
    return null;
  }
  function miles(a, b) {
    const R = 3958.8, r = x => x * Math.PI / 180;
    const dLat = r(b[0] - a[0]), dLon = r(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const cities = Object.keys(C).map(k => k.replace(/\b([a-z])/g, c => c.toUpperCase()).replace(/, ([A-Za-z]{2})$/, (_, s) => ", " + s.toUpperCase()));
  return { C, coords, miles, cities };
})();
