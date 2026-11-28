#!/usr/bin/env python3
"""Fills in real source URLs that were SEEN in search results on 2026-11-27 (existence only).
A human must still open each page and confirm every step before reviewStatus can become approved."""
import json, glob
SEEN = {  # source id suffix -> (title, url)
 "ready-disability": ("Ready.gov: People with Disabilities", "https://www.ready.gov/disability"),
 "us-ready-disability": ("Ready.gov: People with Disabilities", "https://www.ready.gov/disability"),
 "us-ready-flood": ("Ready.gov: Floods", "https://www.ready.gov/floods"),
 "ready-heat": ("Ready.gov: Extreme Heat", "https://www.ready.gov/heat"),
 "who-heat": ("WHO: Climate change, heat and health (fact sheet)", "https://www.who.int/news-room/fact-sheets/detail/climate-change-heat-and-health"),
 "bd-cpp": ("Bangladesh Red Crescent Society: Cyclone Preparedness Programme (CPP)", "https://bdrcs.org/cyclone-preparedness-programm-cpp/"),
}
for f in glob.glob("src/packs/*.v1.json"):
    p = json.load(open(f)); n = 0
    for s in p["sources"]:
        k = s["id"].removeprefix("src-")
        if k in SEEN:
            s["title"], s["url"] = SEEN[k]; s["retrievedOn"] = None; s.pop("retrievedOn"); n += 1
    json.dump(p, open(f, "w"), indent=2, ensure_ascii=False); print(f, n)
