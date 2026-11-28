# Source review sheet (one page, for the human reviewer)
Only a person can set a step to `approved`. For each row: open the link, read the matching section, tick if the step says the same thing in different words, then ask the developer to set the step to `approved` and fill `verifiedOn` / `verifiedBy`.

Read by Claude on 2026-11-28 (summary only, NOT a human verification):
| Pack | Step idea | Source page | What the page says (paraphrase) | Looks consistent? | Human OK |
|---|---|---|---|---|---|
| flood | leave when ordered; never enter floodwater | https://www.ready.gov/floods | leave at once when officials order evacuation; do not walk, swim or drive through floodwater | yes | [ ] |
| heatwave | check in daily, cool place, drink water, extra care if living alone/disabled | https://www.who.int/news-room/fact-sheets/detail/climate-change-heat-and-health (page dated 31 Jul 2026) | check regularly on people with disabilities and people living alone; spend time somewhere cool; drink water; use fans only below about 40 C | yes | [ ] |
| cyclone | follow official signals; CPP volunteers help with warning, shelter, rescue | https://bdrcs.org/cyclone-preparedness-programm-cpp/ | CPP passes on Bangladesh Met Department warning signals and helps with sheltering and rescue | yes (context only) | [ ] |
| all | people with disabilities: plan, support network | https://www.ready.gov/disability | page exists; text not fetched | not read | [ ] |

Still NOT opened by anyone (links remain `TODO-verify`): ready.gov hurricanes, ready.gov power outages, ready.gov winter weather, gov.uk prepare-for-emergencies, BBK Stromausfall, IFRC page. The tool could not fetch them (site error). A human must open them, or the matching steps stay `pending-verification` and the AI stays off for those packs (rule R1).
Also check by a native speaker: every Bangla text (files marked needsNativeReview), emergency numbers per country.
