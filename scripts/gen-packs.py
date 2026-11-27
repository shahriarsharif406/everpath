#!/usr/bin/env python3
"""Generates the cyclone, winter-power and heatwave packs (JSON + en/bn i18n) from one compact spec.
Pack content is ORIGINAL paraphrase of general preparedness advice. Every step stays `pending-verification`
until a human checks it against its official source (see docs/SETUP-BN.md). Run: python3 scripts/gen-packs.py"""
import json, os
ROOT = os.path.join(os.path.dirname(__file__), "..")
PUB, DUE, EXP = "2026-11-27", "2027-05-27", "2027-05-27"
SRC = {
 "ready-hurricane": ("FEMA / Ready.gov", "Hurricanes (TODO-verify exact title)", "TODO-verify: https://www.ready.gov/... (hurricane page)", "US"),
 "ready-disability": ("FEMA / Ready.gov", "People with disabilities (TODO-verify)", "TODO-verify: https://www.ready.gov/... (disability page)", "US"),
 "ready-winter": ("FEMA / Ready.gov", "Winter weather and power outages (TODO-verify)", "TODO-verify: https://www.ready.gov/... (winter weather / power outage pages)", "US"),
 "ready-heat": ("FEMA / Ready.gov", "Extreme heat (TODO-verify)", "TODO-verify: https://www.ready.gov/... (extreme heat page)", "US"),
 "bd-cpp": ("Cyclone Preparedness Programme (CPP), Bangladesh", "TODO-verify (CPP guidance page or leaflet)", "TODO-verify: (official CPP / Ministry of Disaster Management and Relief page)", "BD"),
 "uk-gov-prepare": ("UK Government (gov.uk)", "Prepare for emergencies / power cuts (TODO-verify)", "TODO-verify: https://www.gov.uk/... (prepare for emergencies page)", "GB"),
 "de-bbk-vorsorge": ("Bundesamt für Bevölkerungsschutz und Katastrophenhilfe (BBK)", "Notfallvorsorge / Stromausfall (TODO-verify)", "TODO-verify: https://www.bbk.bund.de/... (Stromausfall page)", "DE"),
 "who-heat": ("World Health Organization (WHO)", "Heat and health (TODO-verify)", "TODO-verify: https://www.who.int/... (heat and health fact sheet)", "INT"),
 "ifrc": ("Red Cross / Red Crescent (IFRC or national society)", "TODO-verify (preparedness guidance)", "TODO-verify: (official Red Cross / Red Crescent page)", "INT"),
}
DEV = ["Device_Ventilator","Device_Oxygen","Device_DialysisHome","Device_PoweredWheelchair","Device_OtherPowered"]
MOB = ["Mobility_WheelchairManual","Mobility_WheelchairPowered","Mobility_Walker","Mobility_LimitedStairs"]

def V(vid, en, bn, applies=None): return dict(id=vid, en=en, bn=bn, appliesIf=applies)
def S(id, phase, pri, mand, fixed, variants, srcs, applies=None, why=None):
    return dict(id=id, phase=phase, priority=pri, mandatory=mand, fixedOrder=fixed, variants=variants, sources=srcs, appliesIf=applies, why=why)

PACKS = {}

PACKS["cyclone"] = dict(hazard="cyclone", regions=["BD","US","EU","UK"], title=("Cyclone plan", "ঘূর্ণিঝড়ের পরিকল্পনা"),
 sources=["bd-cpp","ready-hurricane","ready-disability","ifrc"], steps=[
 S("follow-signals","T-48h","critical",True,True,[
   V("default","Follow the official cyclone warning signals and the instructions of the authorities. This plan supports, but does not replace, them.","সরকারি ঘূর্ণিঝড় সতর্কসংকেত ও কর্তৃপক্ষের নির্দেশ মেনে চলুন। এই পরিকল্পনা সেগুলোর সহায়ক, বিকল্প নয়।"),
   V("simple","Listen to official cyclone warnings. Do what they say first.","ঘূর্ণিঝড়ের সরকারি সতর্কতা শুনুন। আগে তাদের নির্দেশ মানুন।",["Cognitive_SimpleLanguage"]),
   V("deaf","Turn on text and visual alerts on your phone. Ask a helper to message you each official warning signal.","ফোনে লেখা ও দৃশ্যমান সতর্কবার্তা চালু করুন। একজন সহায়ককে বলুন প্রতিটি সরকারি সংকেত আপনাকে বার্তায় জানাতে।",["Hearing_Deaf"]),
   V("blind","Ask a helper to read each official warning to you, or use a radio or phone reader you trust.","একজন সহায়ককে বলুন প্রতিটি সরকারি সতর্কতা আপনাকে পড়ে শোনাতে, অথবা নির্ভরযোগ্য রেডিও বা ফোনের পাঠক ব্যবহার করুন।",["Vision_Blind"])],
   ["bd-cpp","ready-hurricane"], why=("Official warning signals tell you how much time you have. Your plan only helps you use that time.","সরকারি সংকেত থেকে বোঝা যায় আপনার হাতে কতটা সময় আছে। আপনার পরিকল্পনা শুধু সেই সময় কাজে লাগাতে সাহায্য করে।")),
 S("arrange-shelter-help","T-24h","critical",True,False,[
   V("default","Agree now with a helper how you will get to a cyclone shelter. If you cannot walk the way, ask local volunteers or neighbours for help before the storm.","এখনই একজন সহায়কের সাথে ঠিক করুন আপনি কীভাবে ঘূর্ণিঝড় আশ্রয়কেন্দ্রে যাবেন। হেঁটে যেতে না পারলে ঝড়ের আগেই স্থানীয় স্বেচ্ছাসেবক বা প্রতিবেশীর সাহায্য চান।"),
   V("alone","You live alone. Tell a helper or neighbour now that you may need help to reach the shelter. Agree how you will contact each other.","আপনি একা থাকেন। এখনই একজন সহায়ক বা প্রতিবেশীকে জানান যে আশ্রয়কেন্দ্রে যেতে আপনার সাহায্য লাগতে পারে। কীভাবে যোগাযোগ করবেন তা ঠিক করুন।",["Alone_Yes"]),
   V("speech","Send a written message to a helper now saying you need help to reach the shelter. Do not rely on a phone call.","এখনই একজন সহায়ককে লিখিত বার্তা পাঠান যে আশ্রয়কেন্দ্রে যেতে আপনার সাহায্য দরকার। ফোন কলের ওপর নির্ভর করবেন না।",["Speech_None"])],
   ["bd-cpp","ready-disability","ifrc"], applies=MOB+["Alone_Yes"]+DEV+["Vision_Blind","Cognitive_SupportPerson"],
   why=("Moving with a wheelchair, a walker or medical equipment takes more time. Asking early gives helpers time to come.","হুইলচেয়ার, ওয়াকার বা চিকিৎসা-যন্ত্র নিয়ে যেতে বেশি সময় লাগে। আগে থেকে বললে সহায়কদের আসার সময় থাকে।")),
 S("power-backup-shelter","T-24h","critical",True,False,[
   V("default","Charge every device you depend on. Tell your power or device supplier that you rely on it, if that service exists where you live. Pack chargers and spare batteries.","আপনি যে যন্ত্রের ওপর নির্ভর করেন সব চার্জ করুন। আপনার এলাকায় সেবা থাকলে বিদ্যুৎ বা যন্ত্র সরবরাহকারীকে জানান যে আপনি এর ওপর নির্ভরশীল। চার্জার ও অতিরিক্ত ব্যাটারি গুছিয়ে নিন।"),
   V("ventilator","Charge your ventilator and spare batteries. Ask the shelter, if you can, whether it has power for your equipment. Take the charger, the power bank and your supplier’s number.","আপনার ভেন্টিলেটর ও অতিরিক্ত ব্যাটারি চার্জ করুন। সম্ভব হলে আশ্রয়কেন্দ্রে জেনে নিন আপনার যন্ত্রের জন্য বিদ্যুৎ আছে কি না। চার্জার, পাওয়ার ব্যাংক ও সরবরাহকারীর নম্বর সাথে নিন।",["Device_Ventilator"])],
   ["ready-disability","bd-cpp"], applies=DEV, why=("Shelters may have no or little power. Plan for your equipment to run on its own battery.","আশ্রয়কেন্দ্রে বিদ্যুৎ নাও থাকতে পারে বা কম থাকতে পারে। আপনার যন্ত্র যেন নিজের ব্যাটারিতে চলে সেভাবে ভাবুন।")),
 S("dry-bag-medicine","T-24h","high",False,False,[
   V("default","Put medicines, your ID, a list of your needs and your contacts in a waterproof bag. Add water, dry food and a torch.","ওষুধ, পরিচয়পত্র, আপনার প্রয়োজনের তালিকা ও যোগাযোগের নম্বর একটি জলরোধী ব্যাগে রাখুন। সাথে পানি, শুকনো খাবার ও টর্চ নিন।"),
   V("simple","Put your medicines, ID and contacts in a waterproof bag. Add water and food.","ওষুধ, পরিচয়পত্র ও ফোন নম্বর জলরোধী ব্যাগে রাখুন। পানি ও খাবার নিন।",["Cognitive_SimpleLanguage"])],
   ["bd-cpp","ready-hurricane"]),
 S("leave-early","T-6h","critical",True,False,[
   V("default","Go to the shelter early, before the winds become strong. Do not wait for the highest warning signal.","বাতাস জোরালো হওয়ার আগেই আশ্রয়কেন্দ্রে যান। সর্বোচ্চ সংকেতের জন্য অপেক্ষা করবেন না।"),
   *[V("mobility-"+t.split("_")[1].lower(),"Leave much earlier than others. Moving with a wheelchair, a walker or on stairs is slow and roads may become blocked. Go together with your helper.","অন্যদের চেয়ে অনেক আগে রওনা দিন। হুইলচেয়ার, ওয়াকার বা সিঁড়ি নিয়ে চলতে সময় লাগে এবং রাস্তা বন্ধ হয়ে যেতে পারে। সহায়কের সাথে একসাথে যান।",[t]) for t in MOB]],
   ["bd-cpp","ready-disability"], why=("Roads and paths can be blocked early. People who move slowly need the most time.","রাস্তা ও পথ আগেভাগেই বন্ধ হতে পারে। যাঁরা ধীরে চলেন তাঁদের সবচেয়ে বেশি সময় লাগে।")),
 S("shelter-in-place","now","critical",True,True,[
   V("default","If you cannot leave, go to the strongest inner room, away from windows and doors. Stay there until officials say it is safe.","যদি যেতে না পারেন, সবচেয়ে মজবুত ভেতরের ঘরে যান, জানালা ও দরজা থেকে দূরে। কর্তৃপক্ষ নিরাপদ বলা পর্যন্ত সেখানেই থাকুন।"),
   V("simple","If you cannot leave, stay in the strongest inside room. Stay until officials say it is safe.","যেতে না পারলে সবচেয়ে মজবুত ভেতরের ঘরে থাকুন। কর্তৃপক্ষ নিরাপদ না বলা পর্যন্ত থাকুন।",["Cognitive_SimpleLanguage"])],
   ["bd-cpp","ready-hurricane"]),
 S("after-all-clear","after","high",False,False,[
   V("default","After the official all-clear, look for damage and fallen lines before you move. Tell your helper you are safe. Keep devices charging and ask for help if equipment fails.","সরকারি নিরাপদ-ঘোষণার পর চলাফেরার আগে ক্ষয়ক্ষতি ও ছেঁড়া তার দেখে নিন। সহায়ককে জানান আপনি নিরাপদ। যন্ত্র চার্জে রাখুন এবং যন্ত্র বিকল হলে সাহায্য চান।"),
   V("simple","When officials say it is safe, tell your helper you are safe. Charge your devices. Ask for help if something is broken.","কর্তৃপক্ষ নিরাপদ বললে সহায়ককে জানান আপনি নিরাপদ। যন্ত্র চার্জ করুন। কিছু ভেঙে গেলে সাহায্য চান।",["Cognitive_SimpleLanguage"])],
   ["bd-cpp","ifrc"]),
])

PACKS["winter-power"] = dict(hazard="winter-power", regions=["EU","US","UK"], title=("Winter storm and power-cut plan","শীতকালীন ঝড় ও বিদ্যুৎ-বিভ্রাটের পরিকল্পনা"),
 sources=["ready-winter","ready-disability","uk-gov-prepare","de-bbk-vorsorge","ifrc"], steps=[
 S("follow-official-weather","T-48h","critical",True,True,[
   V("default","Follow official weather warnings and the instructions of the authorities. This plan supports, but does not replace, them.","সরকারি আবহাওয়া সতর্কতা ও কর্তৃপক্ষের নির্দেশ মেনে চলুন। এই পরিকল্পনা সেগুলোর সহায়ক, বিকল্প নয়।"),
   V("simple","Listen to official weather warnings. Do what they say first.","আবহাওয়ার সরকারি সতর্কতা শুনুন। আগে তাদের নির্দেশ মানুন।",["Cognitive_SimpleLanguage"]),
   V("deaf","Turn on text and visual alerts on your phone. Ask a helper to message you official warnings.","ফোনে লেখা ও দৃশ্যমান সতর্কবার্তা চালু করুন। সহায়ককে বলুন সরকারি সতর্কতা আপনাকে বার্তায় জানাতে।",["Hearing_Deaf"])],
   ["ready-winter","uk-gov-prepare","de-bbk-vorsorge"]),
 S("power-cut-devices","T-24h","critical",True,False,[
   V("default","Charge every device you depend on and your phone. Ask your power or device supplier whether there is a register or priority help for customers who rely on medical equipment, if that exists where you live.","আপনি যে যন্ত্রের ওপর নির্ভর করেন সেগুলো ও ফোন চার্জ করুন। আপনার এলাকায় থাকলে বিদ্যুৎ বা যন্ত্র সরবরাহকারীকে জিজ্ঞেস করুন চিকিৎসা-যন্ত্রনির্ভর গ্রাহকদের জন্য কোনো তালিকা বা অগ্রাধিকারমূলক সহায়তা আছে কি না।"),
   V("ventilator","Charge your ventilator and every spare battery. Tell your supplier now that you may lose power. Agree with a helper where you will go if the power stays off.","আপনার ভেন্টিলেটর ও সব অতিরিক্ত ব্যাটারি চার্জ করুন। এখনই সরবরাহকারীকে জানান যে বিদ্যুৎ চলে যেতে পারে। বিদ্যুৎ না এলে কোথায় যাবেন তা সহায়কের সাথে ঠিক করুন।",["Device_Ventilator"])],
   ["ready-winter","ready-disability","uk-gov-prepare"], applies=DEV, why=("A power cut can stop equipment that keeps you safe. Preparing before the storm leaves more choices.","বিদ্যুৎ-বিভ্রাটে আপনার নিরাপত্তার যন্ত্র বন্ধ হয়ে যেতে পারে। ঝড়ের আগে প্রস্তুতি নিলে বেশি বিকল্প থাকে।")),
 S("keep-warm-supplies","T-24h","high",False,False,[
   V("default","Gather warm blankets, extra clothes, a torch, batteries, water, food that needs no cooking and your medicines for several days.","গরম কম্বল, বাড়তি কাপড়, টর্চ, ব্যাটারি, পানি, রান্না ছাড়া খাওয়া যায় এমন খাবার এবং কয়েক দিনের ওষুধ জোগাড় করুন।"),
   V("simple","Get blankets, warm clothes, a torch, water, food and your medicines ready.","কম্বল, গরম কাপড়, টর্চ, পানি, খাবার ও ওষুধ তৈরি রাখুন।",["Cognitive_SimpleLanguage"])],
   ["ready-winter","uk-gov-prepare","de-bbk-vorsorge"]),
 S("warm-place-decision","T-6h","critical",True,False,[
   V("default","If your home may lose heat or power and you rely on equipment, go early with a helper to a warm place that has power. Do not wait until roads are bad.","আপনার বাড়িতে তাপ বা বিদ্যুৎ চলে যেতে পারে এবং আপনি যন্ত্রের ওপর নির্ভর করলে সহায়কের সাথে আগেভাগে বিদ্যুৎসহ উষ্ণ জায়গায় যান। রাস্তা খারাপ হওয়ার অপেক্ষা করবেন না।")],
   ["ready-winter","ready-disability"], applies=DEV+["Alone_Yes"]+MOB),
 S("no-fuel-indoors","now","critical",True,True,[
   V("default","Never use a generator, barbecue, camping stove or fuel heater inside a home or garage. They can release carbon monoxide, which is deadly.","জেনারেটর, বারবিকিউ, ক্যাম্পিং স্টোভ বা জ্বালানি-হিটার কখনো বাড়ি বা গ্যারেজের ভেতরে ব্যবহার করবেন না। এগুলো থেকে কার্বন মনোক্সাইড বের হতে পারে, যা প্রাণঘাতী।"),
   V("simple","Never use a generator, barbecue or fuel heater inside. The air can become deadly.","জেনারেটর, বারবিকিউ বা জ্বালানি-হিটার কখনো ঘরের ভেতরে ব্যবহার করবেন না। বাতাস প্রাণঘাতী হয়ে উঠতে পারে।",["Cognitive_SimpleLanguage"])],
   ["ready-winter","de-bbk-vorsorge","uk-gov-prepare"]),
 S("after-power-returns","after","high",False,False,[
   V("default","When power returns, check your equipment before you rely on it. Recharge all batteries and tell your helper how you are.","বিদ্যুৎ ফিরে এলে নির্ভর করার আগে আপনার যন্ত্র পরীক্ষা করুন। সব ব্যাটারি আবার চার্জ করুন এবং সহায়ককে আপনার অবস্থা জানান।")],
   ["ready-winter","ifrc"]),
])

PACKS["heatwave"] = dict(hazard="heatwave", regions=["BD","EU","US","UK"], title=("Heatwave plan","তাপপ্রবাহের পরিকল্পনা"),
 sources=["who-heat","ready-heat","ifrc"], steps=[
 S("follow-heat-warnings","T-24h","critical",True,True,[
   V("default","Follow official heat warnings and health advice. This plan supports, but does not replace, them.","তাপপ্রবাহের সরকারি সতর্কতা ও স্বাস্থ্য-পরামর্শ মেনে চলুন। এই পরিকল্পনা সেগুলোর সহায়ক, বিকল্প নয়।"),
   V("simple","Listen to official heat warnings. Do what they say first.","তাপপ্রবাহের সরকারি সতর্কতা শুনুন। আগে তাদের নির্দেশ মানুন।",["Cognitive_SimpleLanguage"])],
   ["who-heat","ready-heat"]),
 S("cool-space-water","T-24h","critical",True,False,[
   V("default","Find a cool place you can reach and stay in, and keep drinking water. Ask your doctor or pharmacist whether any of your medicines or equipment need extra care in the heat.","আপনি পৌঁছাতে ও থাকতে পারবেন এমন একটি ঠান্ডা জায়গা ঠিক করুন এবং নিয়মিত পানি পান করুন। গরমে আপনার কোনো ওষুধ বা যন্ত্রে বাড়তি যত্ন লাগে কি না তা ডাক্তার বা ফার্মাসিস্টকে জিজ্ঞেস করুন।"),
   V("simple","Stay somewhere cool. Drink water often. Ask your doctor about your medicines.","ঠান্ডা জায়গায় থাকুন। বারবার পানি পান করুন। ওষুধ নিয়ে ডাক্তারকে জিজ্ঞেস করুন।",["Cognitive_SimpleLanguage"])],
   ["who-heat","ready-heat"], why=("Heat is more dangerous for some people and some medicines. A doctor can tell you what applies to you.","গরম কিছু মানুষ ও কিছু ওষুধের জন্য বেশি বিপজ্জনক। আপনার ক্ষেত্রে কী প্রযোজ্য তা ডাক্তার বলতে পারবেন।")),
 S("power-for-cooling","T-24h","high",False,False,[
   V("default","If your cooling or equipment needs power, charge devices and plan what you will do if the power fails during the heat.","আপনার শীতলীকরণ বা যন্ত্রে বিদ্যুৎ লাগলে যন্ত্র চার্জ করে রাখুন এবং গরমের মধ্যে বিদ্যুৎ গেলে কী করবেন তা ঠিক করুন।")],
   ["ready-heat","who-heat"], applies=DEV),
 S("check-in-helper","now","high",False,False,[
   V("default","Check in with a helper at least once a day during the heatwave. Tell them at once if you feel dizzy, confused or very unwell, and call emergency services if it is serious.","তাপপ্রবাহের সময় অন্তত দিনে একবার সহায়কের সাথে যোগাযোগ করুন। মাথা ঘোরা, বিভ্রান্তি বা খুব অসুস্থ লাগলে সাথে সাথে জানান এবং গুরুতর হলে জরুরি সেবায় ফোন করুন।"),
   V("alone","You live alone. Agree a time each day to message a helper. If you do not reply, they should check on you.","আপনি একা থাকেন। প্রতিদিন একটি সময় ঠিক করুন যখন সহায়ককে বার্তা দেবেন। উত্তর না দিলে তিনি যেন আপনার খোঁজ নেন।",["Alone_Yes"])],
   ["who-heat","ifrc"]),
])

def build(pid, spec):
    en, bn = {}, {}
    en[f"{pid}.title"], bn[f"{pid}.title"] = spec["title"]
    steps = []
    for st in spec["steps"]:
        variants = []
        for v in st["variants"]:
            k = f"{pid}.{st['id']}.{v['id'].split('-')[0]}" if v["id"].startswith("mobility-") else f"{pid}.{st['id']}.{v['id']}"; en[k], bn[k] = v["en"], v["bn"]
            variants.append({"id": v["id"], "textKey": k, **({"appliesIf": v["appliesIf"]} if v["appliesIf"] else {})})
        step = {"id": st["id"], "phase": st["phase"], "priority": st["priority"], "mandatory": st["mandatory"], "fixedOrder": st["fixedOrder"]}
        if st["appliesIf"]: step["appliesIf"] = st["appliesIf"]
        step["variants"] = variants
        if st["why"]:
            wk = f"{pid}.{st['id']}.why"; en[wk], bn[wk] = st["why"]; step["explanationKeys"] = [wk]
        step.update({"sourceIds": [f"src-{s}" for s in st["sources"]], "version": "1.0.0", "expiresOn": EXP, "reviewStatus": "pending-verification"})
        steps.append(step)
    sources = []
    for s in spec["sources"]:
        a, t, u, c = SRC[s]
        sources.append({"id": f"src-{s}", "authority": a, "title": t, "url": u, "country": c, "licenceNote": "Paraphrased; not quoted"})
    pack = {"schemaVersion": 1, "id": pid, "hazard": spec["hazard"], "version": "1.0.0", "regions": spec["regions"], "languages": ["en","bn"],
            "title": {"textKey": f"{pid}.title"}, "disclaimerKey": "common.disclaimer.official", "sources": sources, "steps": steps, "publishedOn": PUB, "reviewDueOn": DUE}
    return pack, en, bn

for pid, spec in PACKS.items():
    pack, en, bn = build(pid, spec)
    json.dump(pack, open(f"{ROOT}/src/packs/{pid}.v1.json","w"), indent=2, ensure_ascii=False)
    json.dump(en, open(f"{ROOT}/src/i18n/packs/{pid}.en.json","w"), indent=2, ensure_ascii=False)
    json.dump({"_meta": {"needsNativeReview": True}, **bn}, open(f"{ROOT}/src/i18n/packs/{pid}.bn.json","w"), indent=2, ensure_ascii=False)
    print(pid, len(pack["steps"]), "steps")
