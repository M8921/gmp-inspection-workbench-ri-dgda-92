# GSDP inspection checklist items (WHO TRS 1025 Annex 7, PIC/S PE 011-1, PIC/S PI 044-1, WHO TRS 961 Annex 9).
# Questions are written for the inspector; references point to the clauses in clauses.py.
# Fields: category, question, risk, activity (D = document review, S = site tour), system, elements, areas, product/activity paths, clause keys

ELEMENTS = [
 "Quality management system (policy, change control, deviations, CAPA)",  # 1
 "Quality risk management",                                                 # 2
 "Management review",                                                       # 3
 "Personnel, responsible person and training",                              # 4
 "Premises, warehousing and security",                                      # 5
 "Temperature and environmental control (mapping, monitoring)",             # 6
 "Equipment, calibration and maintenance",                                  # 7
 "Computerised systems and data integrity",                                 # 8
 "Qualification and validation",                                            # 9
 "Documentation and records",                                               # 10
 "Supplier and customer qualification",                                     # 11
 "Receipt of products",                                                     # 12
 "Storage, stock control and rotation",                                     # 13
 "Picking, dispatch and supply",                                            # 14
 "Transportation and products in transit",                                  # 15
 "Shipping containers, packaging and labelling",                            # 16
 "Complaints",                                                              # 17
 "Returns, rejected products and destruction",                              # 18
 "Recalls",                                                                 # 19
 "Substandard and falsified products",                                      # 20
 "Outsourced (contract) activities",                                        # 21
 "Self-inspection",                                                         # 22
 "Import, export, repackaging and e-commerce",                              # 23
]
SYSTEMS = ["Quality System", "Facilities & Equipment System", "Materials System (receipt, storage, inventory)",
           "Distribution & Transportation System", "Documentation & Data System", "Personnel & Organisation System"]
AREAS = ["Quality / office (QA, records, computer systems)", "Receiving bay", "Ambient storage area",
         "Cold rooms, refrigerators and freezers", "Quarantine, returns, rejected and recall areas",
         "Picking, packing and dispatch", "Vehicles and transport", "Controlled and hazardous product stores"]
PATHS = [  # id, labels (group, label)
 (1, ["Storage condition", "Ambient / controlled room temperature (15-25 C or 15-30 C)"]),
 (2, ["Storage condition", "Refrigerated 2-8 C (vaccines, biologicals, insulin)"]),
 (3, ["Storage condition", "Frozen (-20 C +/- 5)"]),
 (4, ["Storage condition", "Ultra-cold / deep frozen (-70 C and below, e.g. mRNA vaccines)"]),
 (5, ["Special product", "Narcotics, psychotropics and other controlled drugs"]),
 (6, ["Special product", "Hazardous, radioactive, highly active, flammable or dry ice / LN2"]),
 (7, ["Activity", "Import and export (including free zones)"]),
 (8, ["Activity", "Own transport fleet"]),
 (9, ["Activity", "Outsourced storage or transport (3PL, carriers, hubs)"]),
 (10, ["Activity", "Repackaging or relabelling"]),
 (11, ["Activity", "E-commerce, internet sales or brokering"]),
]
COLD = [2, 3, 4]
# areas
Q, RB, AS, CS, QR, DP, VT, CH = range(1, 9)
CR, MA, MI = "Critical", "Major", "Minor"

R = []
def I(cat, q, risk, act, sys, el, ar, pa, refs):
    R.append(dict(cat=cat, q=q, risk=risk, act=1 if act == "D" else 2, sys=sys, el=el, ar=ar, pa=pa, refs=refs))

# ---------------- General and licensing ----------------
c = "General and licensing"
I(c, "Does the entity hold a valid licence/authorisation for storage and distribution of medical products, issued under national law, and is it displayed or available?", CR, "D", 1, [1], [Q], [], ["A7 18.2", "A7 4.2", "AM 1"])
I(c, "Do the activities actually performed (procurement, holding, supply, import, export, contract operations) match those stated on the licence or application?", MA, "D", 1, [1, 23], [Q], [], ["AM 1", "A7 18.1"])
I(c, "Do the product types handled (prescription medicines, vaccines/biologicals, controlled drugs, cold chain products, medical gases, unregistered or donated products) match the licence scope?", MA, "D", 1, [1], [Q], [], ["AM 1", "A7 18.2"])
I(c, "Were deficiencies from the previous inspection closed with effective CAPA as committed in the company's response?", MA, "D", 1, [1], [Q], [], ["AM 1", "A7 21.7"])
I(c, "Were significant changes since the last inspection (premises, equipment, computer systems, contractors, key personnel, product range) managed under change control and notified to the authority where required?", MA, "D", 1, [1], [Q], [], ["AM 1", "GDP 1.2.6"])
I(c, "Is a current site master file or equivalent description of the facility, activities, storage capacity and product categories available?", MI, "D", 5, [10], [Q], [], ["A7 21.5", "GDP 1.2.2"])
I(c, "Are donated medical products, where handled, received, stored and distributed under the same GSP/GDP controls as other products?", MA, "D", 1, [1], [Q], [], ["A7 4.2"])

# ---------------- Quality management ----------------
c = "Quality management"
I(c, "Is there a documented quality system covering GSP, GDP, quality risk management and management review, proportionate to the size and complexity of the operation?", CR, "D", 1, [1], [Q], [], ["A7 5.1", "GDP 1.2.2", "GDP 1.2.5"])
I(c, "Is there an authorised written quality policy (or quality manual) stating the organisation's quality intentions?", MA, "D", 1, [1], [Q], [], ["A7 5.4", "GDP 1.2.2"])
I(c, "Does senior management demonstrate responsibility for the quality system by providing adequate resources (staff, premises, equipment, facilities)?", MA, "D", 1, [1, 3], [Q], [], ["A7 5.2", "GDP 1.2.4"])
I(c, "Is there an authorised, current organisation chart showing responsibility, authority and reporting relationships?", MI, "D", 6, [1, 4], [Q], [], ["A7 5.5", "GDP 2.2.2", "AM 3"])
I(c, "Is there a change control procedure based on QRM, and a change log since the last inspection showing classification, assessment, approval and authority notification where required?", MA, "D", 1, [1, 2], [Q], [], ["GDP 1.2.6", "A7 5.3", "AM 2"])
I(c, "Is there a deviation procedure, and are deviations logged, classified by risk, investigated for root cause and closed with documented CAPA?", MA, "D", 1, [1], [Q], [], ["GDP 1.2.7", "A7 5.3", "AM 2"])
I(c, "Is CAPA tracked to completion with verification of effectiveness, and are overdue CAPAs escalated?", MA, "D", 1, [1], [Q], [], ["GDP 1.2.7", "A7 11.5", "AM 9"])
I(c, "Are records made at the time each activity is performed (contemporaneous recording)?", MA, "S", 5, [1, 10], [], [], ["GDP 1.2.7", "GDP 4.1"])
I(c, "Does the quality system ensure products are delivered to the right recipients within a satisfactory time?", MA, "D", 4, [1, 14], [Q], [], ["GDP 1.2.7", "A7 5.3"])
I(c, "Does the quality system cover the control and review of outsourced activities (assessment of the acceptor, defined responsibilities, performance monitoring)?", MA, "D", 1, [1, 21], [Q], [], ["GDP 1.3", "A7 5.3", "AM 2"])
I(c, "Are the quality system procedures, processes and resources sufficient for the activities actually performed?", MA, "D", 1, [1], [Q], [], ["A7 5.7", "GDP 1.2.1"])

c = "Quality risk management"
I(c, "Is there a documented QRM procedure for assessing, controlling, communicating and reviewing risks at all stages of the supply chain?", MA, "D", 1, [2], [Q], [], ["A7 6.1", "GDP 1.5.1", "AM 2"])
I(c, "Are risk evaluations based on scientific knowledge and experience and linked to patient protection, with effort proportionate to the risk (ICH Q9 principles)?", MA, "D", 1, [2], [Q], [], ["A7 6.2", "GDP 1.5.2"])
I(c, "Is QRM applied in change control, deviations, complaints, supplier/customer qualification, outsourcing and transport route planning?", MA, "D", 1, [2], [Q], [], ["AM 2", "GDP 1.2.6", "GDP 9.1.2"])
I(c, "Are risk controls implemented and their effectiveness reviewed periodically, with the risk register kept up to date?", MI, "D", 1, [2], [Q], [], ["A7 6.3"])

c = "Management review"
I(c, "Is there a procedure for periodic management review with participation of senior management?", MA, "D", 1, [3], [Q], [], ["A7 7.1", "GDP 1.4.1", "AM 2"])
I(c, "Does the management review use quality metrics and KPIs (complaints, recalls, returns, deviations, temperature excursions, audit and inspection results, CAPA status)?", MA, "D", 1, [3], [Q], [], ["A7 7.1", "GDP 1.4.1"])
I(c, "Does the management review consider new regulations, guidance, quality issues, innovations and business changes?", MI, "D", 1, [3], [Q], [], ["GDP 1.4.1"])
I(c, "Are minutes of management review available, outcomes documented promptly, actions followed up and communicated internally?", MI, "D", 1, [3], [Q], [], ["A7 7.2", "GDP 1.4.2"])

# ---------------- Personnel ----------------
c = "Personnel"
I(c, "Is there a sufficient number of competent personnel at all stages of storage and distribution, matched to the volume and scope of activities?", MA, "S", 6, [4], [], [], ["A7 16.1", "GDP 2.2.1", "AM 3"])
I(c, "Has a responsible/designated person for GDP and the quality system been appointed, with appropriate qualification, experience and authority, preferably independent of operations?", CR, "D", 6, [4], [Q], [], ["A7 16.3", "GDP 2.3.1", "GDP 1.2.3"])
I(c, "Does the responsible person's job description define their decision-making authority and duties (QMS, records, training, recalls, complaints, supplier/customer approval, subcontract approval, self-inspection, disposition of returned/rejected/recalled/falsified products)?", MA, "D", 6, [4], [Q], [], ["GDP 2.3.3", "GDP 2.3.5", "AM 3"])
I(c, "Is the responsible person (or a deputy) available and are out-of-hours contacts nominated; are delegated duties recorded?", MA, "D", 6, [4], [Q], [], ["GDP 2.3.2", "GDP 2.3.5"])
I(c, "Do key staff have written job descriptions, including deputy arrangements, that they understand?", MI, "D", 6, [4], [Q], [], ["A7 5.6", "GDP 2.2.3", "AM 3"])
I(c, "Do staff have the authority and resources to follow the quality system and to identify and correct deviations, and are they protected from commercial or other pressures affecting quality?", MA, "D", 6, [4], [Q], [], ["A7 16.4", "A7 16.5"])
I(c, "Is there a written initial and continuing training programme covering GSP/GDP, relevant SOPs and job-specific tasks, completed before staff start work?", MA, "D", 6, [4], [Q], [], ["A7 16.7", "GDP 2.4.1", "GDP 2.4.2", "AM 3"])
I(c, "Does training cover product identification, product security and detection of falsified products?", MA, "D", 6, [4, 20], [Q], [], ["A7 16.7", "GDP 2.4.3", "AM 3"])
I(c, "Do staff handling cold chain products receive specific training (cold chain principles, packing of insulated boxes, cool pack conditioning, freeze sensitivity, excursion handling)?", MA, "D", 6, [4, 6], [Q], COLD, ["GDP 2.4.4", "GDP 9.4.6", "AM 3"])
I(c, "Do staff handling narcotics, radioactive or hazardous products receive specific training?", MA, "D", 6, [4], [Q], [5, 6], ["A7 16.8", "GDP 2.4.4"])
I(c, "Are training records (attendance, content, assessment) kept, and is training effectiveness periodically assessed?", MI, "D", 6, [4], [Q], [], ["A7 16.10", "GDP 2.4.5", "AM 3"])
I(c, "Are staff retrained when SOPs are revised?", MI, "D", 6, [4], [Q], [], ["AM 3", "GDP 2.4.2"])
I(c, "Are drivers and transport staff trained in GDP and do they have access to relevant procedures?", MA, "D", 6, [4, 15], [Q, VT], [8], ["AM 10", "GDP 2.4.1"])
I(c, "Are hygiene procedures (health, personal hygiene, clothing) established and followed, with suitable and protective clothing provided?", MI, "S", 6, [4], [], [], ["A7 16.9", "A7 16.11", "A7 16.12", "GDP 2.5"])
I(c, "Are safety procedures in place covering personnel, property, environmental protection and product integrity?", MI, "D", 6, [4, 5], [Q], [], ["A7 16.6"])
I(c, "Do employment terms and vetting of staff, including temporary and contract staff, minimise the risk of diversion, theft, tampering or falsification, with a code of practice to address it?", MA, "D", 6, [4, 20], [Q], [], ["A7 16.13", "A7 16.14", "AM 6"])

# ---------------- Premises ----------------
c = "Premises"
I(c, "Are the premises suitably located, designed, built and maintained for receipt, storage, picking, packing and dispatch, and structurally sound?", MA, "S", 2, [5], [], [], ["A7 12.1", "GDP 3.2.1"])
I(c, "Is there sufficient space, lighting and ventilation for orderly storage of all product categories and for segregation?", MA, "S", 2, [5], [AS, CS], [], ["A7 12.2", "A7 12.20", "GDP 3.2.1", "AM 4"])
I(c, "Is the storage capacity (ambient and cold) adequate for peak stock levels, without overstocking aisles or cold rooms?", MA, "S", 2, [5], [AS, CS], [], ["A7 12.20", "A9 4.2"])
I(c, "Is access to the premises and storage areas restricted to authorised staff, with an intruder alarm and access control, and are visitors accompanied?", MA, "S", 2, [5], [AS, CS, CH], [], ["A7 12.3", "A7 12.19", "GDP 3.2.8", "AM 4"])
I(c, "Are security measures (CCTV, alarm monitoring, key control) proportionate to the products handled?", MA, "S", 2, [5], [], [], ["AM 6", "A7 12.3"])
I(c, "Are receiving and dispatch bays separated from each other (where possible) and from storage areas, and do they protect products from weather?", MA, "S", 2, [5, 12, 14], [RB, DP], [], ["A7 12.5", "GDP 3.2.7", "AM 4"])
I(c, "Are receiving and dispatch areas suitably equipped, with designated inspection areas?", MI, "S", 2, [5, 12], [RB, DP], [], ["A7 12.6", "GDP 3.2.7"])
I(c, "Are quarantine, rejected, returned, recalled, expired and suspected falsified products physically segregated in clearly marked areas with restricted access (including in cold rooms and refrigerators)?", CR, "S", 3, [5, 13], [QR, CS], [], ["A7 12.26", "GDP 3.2.4", "AM 4"])
I(c, "Where status is controlled electronically instead of physical separation, is the system validated and does it provide equivalent security?", MA, "D", 5, [5, 8], [Q], [], ["A7 12.26", "GDP 3.2.3"])
I(c, "Are narcotics, psychotropics and other controlled drugs stored in a dedicated, locked area in line with international conventions and national law?", CR, "S", 3, [5], [CH], [5], ["A7 12.28", "A7 12.31", "GDP 3.2.5"])
I(c, "Are radioactive, highly active, hazardous, flammable and explosive products stored in dedicated areas with additional safety and security measures?", CR, "S", 2, [5], [CH], [6], ["A7 12.28", "GDP 3.2.6"])
I(c, "Are premises clean and free from litter and dust, with a written cleaning/sanitation programme and records?", MI, "S", 2, [5], [], [], ["A7 12.7", "A7 12.24", "GDP 3.2.9", "AM 4"])
I(c, "Are cleaning equipment and agents stored and used so that they do not become a source of contamination?", MI, "S", 2, [5], [], [], ["A7 12.7", "GDP 3.2.9"])
I(c, "Is there a preventive pest control programme (bait map, contractor reports, trend review) and is there no evidence of pests?", MA, "S", 2, [5], [], [], ["A7 12.8", "GDP 3.2.10", "AM 4"])
I(c, "Are rest, toilet, washing and canteen facilities separated from storage areas, and is eating, drinking, smoking and personal medication prohibited in storage areas?", MI, "S", 2, [5], [], [], ["A7 12.9", "GDP 3.2.11"])
I(c, "Is there a written procedure for spillage and breakage, with spill kits available and clean-up removing all contamination risk?", MI, "S", 3, [5, 13], [AS, CS], [], ["A7 12.25", "A7 18.10", "A7 18.42"])
I(c, "Is there a written fire control procedure (prevention, detection, drills) with fire detection and fire-fighting equipment available and regularly serviced?", MA, "S", 2, [5], [], [], ["A7 12.33"])
I(c, "Where premises are operated by another party, is there a written contract and, where required, a separate authorisation for that site?", MA, "D", 1, [5, 21], [Q], [9], ["GDP 3.2.2"])

# ---------------- Temperature and environment control ----------------
c = "Temperature and environment control"
I(c, "Are storage conditions in all areas in line with the product labelling and manufacturer's information (see WHO recommended storage conditions)?", CR, "S", 3, [6, 13], [AS, CS], [], ["A7 12.34", "A7 12.22", "A7 App1"])
I(c, "Have storage areas been temperature mapped (and humidity mapped where relevant) before use, with hot and cold spots identified?", CR, "D", 2, [6, 9], [Q], [], ["A7 12.36", "GDP 3.3.2", "AM 4"])
I(c, "Is mapping repeated after significant changes (layout, HVAC, racking, set points) and periodically based on risk, including seasonal (summer/winter) extremes?", MA, "D", 2, [6, 9], [Q], [], ["GDP 3.3.2", "A9 4.7"])
I(c, "Are monitoring probes located at the hot and cold spots identified by mapping, and is the probe placement justified?", MA, "S", 2, [6], [AS, CS], [], ["GDP 3.3.2", "A9 4.5.1", "AM 4"])
I(c, "For small premises at room temperature where mapping was not done, has a risk assessment of heating and cooling sources been performed and monitors placed accordingly?", MI, "D", 2, [6, 2], [Q], [1], ["GDP 3.3.2"])
I(c, "Is temperature continuously monitored and recorded in all storage areas, with records reviewed and retained?", CR, "S", 2, [6], [AS, CS], [], ["A7 12.37", "GDP 3.3.1", "AM 4"])
I(c, "Is humidity controlled and monitored where products require it or national law requires it (not more than 60% RH for dry storage)?", MA, "S", 2, [6], [AS], [1], ["A7 12.37", "A7 App1", "AM 4"])
I(c, "Is the HVAC system designed, installed, qualified and maintained to achieve the required storage conditions across the annual ambient range?", MA, "D", 2, [6, 7, 9], [Q], [], ["A7 12.35", "A9 4.3"])
I(c, "Are products protected from direct sunlight and from light where labelled 'protect from light'?", MI, "S", 3, [6, 13], [AS], [1], ["A7 12.23", "GDP 5.5.1", "A7 App1"])
I(c, "Is there a written procedure for temperature excursions in storage, including immediate actions, quarantine, impact assessment with the manufacturer/MAH and documented decision?", CR, "D", 1, [6, 1], [Q], [], ["A7 18.40", "AM 4", "A9 9.1"])
I(c, "Are temperature excursions investigated, with root cause, product impact assessment and CAPA recorded, and are trends reviewed (at least monthly)?", MA, "D", 1, [6, 1], [Q], [], ["A7 18.40", "A9 9.3.1"])
I(c, "Are there alarms with appropriate high and low set points that alert responsible staff out of hours (e.g. SMS/dial-out), with a call-out list and escalation?", CR, "S", 2, [6, 7], [CS, AS], [], ["GDP 3.4.3", "A9 4.6.1", "AM 4"])
I(c, "Are temperature alarms functionally tested at their set points at regular intervals (at least every six months) and the tests recorded?", MA, "D", 2, [6, 7], [Q], [], ["GDP 3.4.3", "A9 4.10.3"])

# ---------------- Cold chain storage (TTSPP) ----------------
c = "Cold chain storage"
I(c, "Are cold rooms, freezer rooms, refrigerators and freezers able to hold the required range across the full annual ambient range, and are purpose-built pharmaceutical units used (domestic units only if independently tested)?", CR, "S", 2, [6, 7], [CS], COLD, ["A9 4.3", "A7 14.1"])
I(c, "Have cold rooms and refrigeration equipment been qualified (IQ/OQ/PQ) empty and loaded, with zones unsuitable for storage (near evaporators, doors, coils) defined and marked?", CR, "D", 2, [6, 9], [Q, CS], COLD, ["A9 4.7", "A7 15.2", "GDP 3.6.2"])
I(c, "Has the hold-over time on power failure been determined for each cold store, and is it reflected in the contingency plan?", MA, "D", 2, [6, 9], [Q], COLD, ["A9 4.7", "A9 3.9.2"])
I(c, "Are control and monitoring sensors independent of each other, accurate to at least +/-0.5 C, and recording at least six readings per hour, including during power failure?", MA, "S", 2, [6, 7], [CS], COLD, ["A9 4.5.1", "A9 4.5.2"])
I(c, "Where manual temperature recording is used, are readings taken at least twice daily including weekends and public holidays?", MA, "D", 2, [6], [CS], COLD, ["A9 4.5.2"])
I(c, "Is there back-up power (UPS for monitoring/alarms, automatic standby generator with adequate fuel) for cold storage and monitoring equipment, tested and serviced with records?", CR, "S", 2, [6, 7], [CS], COLD, ["A9 3.9.1", "AM 4"])
I(c, "Is there a written contingency plan for refrigeration or power failure (emergency cooling, alternative storage, transfer of stock), and has it been tested?", CR, "D", 1, [6, 2], [Q], COLD, ["A9 3.9.2", "A9 4.9", "GDP 3.4.4", "AM 4"])
I(c, "Are products in cold rooms and refrigerators stored off the floor, away from evaporators and walls, with no frost or ice build-up and no food or non-pharmaceutical items?", MA, "S", 3, [6, 13], [CS], COLD, ["A9 4.8", "A7 12.23"])
I(c, "Are freeze-sensitive vaccines and biologicals protected from freezing in storage (no placement near cold air outlets or freezer compartments; freeze indicators where used)?", CR, "S", 3, [6, 13], [CS], [2], ["A9 6.9", "A9 4.7", "A7 18.39"])
I(c, "Are ultra-cold freezers (-60 to -90 C) for mRNA and similar products qualified, monitored with suitable low-range probes, alarmed and backed up (e.g. dry ice/LN2 contingency)?", CR, "S", 2, [6, 7], [CS], [4], ["A9 4.3", "A9 4.7", "A9 3.9.2"])
I(c, "Is refrigeration equipment under planned preventive maintenance with prompt emergency repair arrangements?", MA, "D", 2, [7], [Q], COLD, ["A9 4.9", "GDP 3.4.1"])
I(c, "Are cold room door-opening practices, curtains or ante-rooms controlled to limit temperature disturbance during loading and picking?", MI, "S", 2, [6], [CS], COLD, ["A9 4.7", "A7 12.22"])
I(c, "Are vaccine vial monitors (VVMs) or other time-temperature indicators checked and recorded, and are batches issued in EEFO order unless VVM status justifies otherwise?", MA, "S", 3, [6, 13], [CS], [2], ["A9 8.3.1", "A9 8.2.1"])

# ---------------- Equipment and computerised systems ----------------
c = "Equipment"
I(c, "Is equipment affecting storage and distribution (cold stores, racking, MHE, monitoring systems, AHUs) suitable, properly located and under planned maintenance?", MA, "S", 2, [7], [], [], ["A7 14.1", "GDP 3.4.1", "AM 4"])
I(c, "Are temperature and humidity monitoring devices calibrated at risk-based intervals (at least annually) against standards traceable to national/international standards, over their operating range?", CR, "D", 2, [7, 6], [Q], [], ["GDP 3.4.2", "GDP 3.4.3", "A9 4.10.1", "AM 4"])
I(c, "Are records of repair, maintenance and calibration of key equipment kept and their results reviewed?", MA, "D", 2, [7], [Q], [], ["GDP 3.4.5", "AM 4"])
I(c, "Are procedures in place to protect product integrity during repair, maintenance or calibration and in case of equipment failure?", MA, "D", 2, [7], [Q], [], ["GDP 3.4.4", "AM 4"])
I(c, "Are alarms for other critical deviations (e.g. automated picking or conveyor failures, access control failures) in place and tested?", MI, "S", 2, [7], [DP], [], ["AM 4", "GDP 3.4.3"])
I(c, "Do automated storage and retrieval systems meet GSP/GDP expectations (validated, with FEFO logic and status control)?", MA, "D", 2, [7, 8], [AS], [], ["A7 18.4"])

c = "Computerised systems"
I(c, "Is there an inventory of computerised systems (warehouse management, ERP, temperature monitoring, track-and-trace) with a current written description and diagrams?", MI, "D", 5, [8], [Q], [], ["GDP 3.5.2", "AM 4"])
I(c, "Have GxP computerised systems been validated or verified before use and after changes, in line with WHO or equivalent guidance?", MA, "D", 5, [8, 9], [Q], [], ["GDP 3.5.1", "A7 14.5", "AM 4"])
I(c, "Is data entry and change restricted to authorised persons through role-based access, with periodic access reviews?", MA, "D", 5, [8], [Q], [], ["GDP 3.5.3", "A7 14.4", "AM 4"])
I(c, "Do systems keep audit trails of GxP data changes, and are audit trails reviewed?", MA, "D", 5, [8, 10], [Q], [], ["AM 4", "A7 17.6"])
I(c, "Are data backed up regularly, checked for accessibility and restorability, and back-ups stored separately and securely for the retention period (at least 5 years)?", MA, "D", 5, [8], [Q], [], ["GDP 3.5.4", "A7 17.6", "AM 4"])
I(c, "Are there procedures for system failure, power loss and disaster recovery, including data restoration and manual fall-back?", MA, "D", 5, [8], [Q], [], ["GDP 3.5.5", "AM 4"])
I(c, "Does the electronic temperature monitoring system protect raw data from alteration, with time-synchronised records and secure storage?", MA, "D", 5, [8, 6], [Q], [], ["A7 17.6", "GDP 3.5.4"])
I(c, "Where e-commerce or internet transactions are used, do procedures and systems ensure traceability, authorised access and supply only to authorised customers?", MA, "D", 5, [8, 23], [Q], [11], ["A7 14.3", "A7 14.4"])

c = "Qualification and validation"
I(c, "Have the needs for equipment qualification and process validation been identified using documented risk assessment (storage, picking/packing, transport)?", MA, "D", 2, [9, 2], [Q], [], ["A7 15.1", "GDP 3.6.1", "AM 4"])
I(c, "Have premises, utilities, equipment, instruments, processes and procedures been considered for qualification and validation?", MA, "D", 2, [9], [Q], [], ["A7 15.2"])
I(c, "Are qualification and validation performed under approved protocols, with reports summarising results, deviations addressed and formal approval before use?", MA, "D", 2, [9], [Q], [], ["A7 15.3", "GDP 3.6.3", "AM 4"])
I(c, "Are criteria for requalification and revalidation (after repair, modification or periodically) defined and followed?", MI, "D", 2, [9], [Q], [], ["GDP 3.6.2", "AM 4"])

# ---------------- Documentation ----------------
c = "Documentation"
I(c, "Is there a procedure for preparation, review, approval, distribution and control of documents, with a master index?", MA, "D", 5, [10], [Q], [], ["A7 17.2", "A7 17.7", "AM 5"])
I(c, "Are SOPs clear, in a language understood by staff, approved, signed and dated by designated persons and under version control?", MA, "D", 5, [10], [Q], [], ["A7 17.3", "A7 17.4", "GDP 4.2.3", "GDP 4.2.4", "AM 5"])
I(c, "Are only current versions available at the workplace, with superseded versions withdrawn and archived?", MA, "S", 5, [10], [], [], ["A7 17.8", "GDP 4.2.8", "AM 5"])
I(c, "Are documents reviewed regularly and kept up to date?", MI, "D", 5, [10], [Q], [], ["A7 17.8", "GDP 4.2.8", "AM 5"])
I(c, "Are records accurate, legible, indelible, attributable and unambiguous, with corrections signed, dated, reason given and original entry readable?", MA, "S", 5, [10], [], [], ["A7 17.6", "GDP 4.2.5", "AM 5"])
I(c, "Are records stored securely against unauthorised access, alteration, damage or loss, and are they readily retrievable?", MA, "S", 5, [10], [Q], [], ["A7 17.9", "AM 5"])
I(c, "Are records retained for the period required by national law (and at least 5 years)?", MA, "D", 5, [10], [Q], [], ["GDP 4.2.6", "A7 17.10"])
I(c, "Do receipt and supply records show date, product, quantity, batch and expiry, supplier/customer name and address, and allow full traceability from purchase to onward sale?", CR, "D", 5, [10, 14], [Q], [], ["A7 17.10", "GDP 4.2.9", "AM 5"])
I(c, "Are purchase and sales invoices, delivery notes and, where applicable, customs documents available and consistent?", MA, "D", 5, [10], [Q], [], ["AM 5"])
I(c, "Is every container labelled with at least product name, batch number, expiry date and storage conditions?", MA, "S", 3, [10, 16], [AS, CS], [], ["A7 17.11", "A7 18.15"])
I(c, "Is personal data of staff, complainants and customers processed in line with national data protection law?", MI, "D", 5, [10], [Q], [], ["GDP 4.2.2"])

# ---------------- Supplier and customer qualification ----------------
c = "Supplier qualification"
I(c, "Are medical products procured only from suppliers holding a valid manufacturing or wholesale distribution authorisation covering those products?", CR, "D", 3, [11], [Q], [], ["A7 18.5", "GDP 5.2.1", "AM 6"])
I(c, "Is there a documented supplier qualification and approval procedure, and an approved supplier list?", MA, "D", 3, [11], [Q], [], ["GDP 5.2.3", "AM 6"])
I(c, "When buying from another wholesaler, is the supplier's authorisation and GDP compliance verified (e.g. licence copy, authority database, GDP certificate)?", MA, "D", 3, [11], [Q], [], ["GDP 5.2.2", "AM 6"])
I(c, "Is due diligence performed on new suppliers (reputation, offers of falsification-prone products, unusual quantities, product range, abnormal prices)?", MA, "D", 3, [11, 20], [Q], [], ["GDP 5.2.4", "AM 6"])
I(c, "Are suppliers re-qualified periodically based on risk, with records kept?", MI, "D", 3, [11], [Q], [], ["GDP 5.2.3", "AM 6"])

c = "Customer qualification"
I(c, "Are products supplied only to persons or entities authorised to receive them, with proof of authorisation obtained before supply?", CR, "D", 4, [11], [Q], [], ["A7 18.32", "GDP 5.3.1", "AM 6"])
I(c, "Is there a customer qualification procedure, including for new accounts, with a list of qualified customers and periodic re-checks?", MA, "D", 4, [11], [Q], [], ["GDP 5.3.2", "AM 6"])
I(c, "Are sales of products at risk of diversion or misuse monitored, unusual orders investigated and reported to the authority where needed?", MA, "D", 4, [11, 20], [Q], [5], ["GDP 5.3.3", "AM 6"])
I(c, "Is dispatch started only after a valid documented order is received?", MA, "D", 4, [11, 14], [Q], [], ["A7 18.33"])

# ---------------- Receipt ----------------
c = "Receipt"
I(c, "Is there a written receipt procedure, and is each delivery checked against the purchase order and delivery documents (product, supplier, quantity, batch, expiry)?", MA, "S", 3, [12], [RB], [], ["A7 12.10", "GDP 5.4.1", "AM 6"])
I(c, "Are deliveries checked for damage, seal integrity, tampering, labelling, completeness and, where applicable, certificates of analysis?", MA, "S", 3, [12, 20], [RB], [], ["A7 18.6", "A7 12.12"])
I(c, "Are multi-batch consignments subdivided by supplier batch and each batch handled separately?", MI, "S", 3, [12], [RB], [], ["A7 12.11"])
I(c, "Are cold chain products handled first on receipt, transport temperature records/indicators reviewed, and products moved promptly to the correct storage?", CR, "S", 3, [12, 6], [RB, CS], COLD, ["A7 12.16", "GDP 5.4.2", "A9 8.2.1", "AM 6"])
I(c, "Are products with unacceptable transit excursions quarantined and evaluated with the supplier/manufacturer before release?", CR, "D", 3, [12, 6], [RB, QR], COLD, ["A9 8.2.2", "A7 18.40"])
I(c, "Are products needing special storage or controlled access (e.g. narcotics) processed promptly and stored accordingly?", MA, "S", 3, [12], [RB, CH], [5, 6], ["A7 18.8", "GDP 5.4.2"])
I(c, "Are products held in quarantine until release to saleable stock is authorised under a written procedure?", CR, "S", 3, [12, 13], [RB, QR], [], ["A7 12.17", "GDP 5.4.3", "AM 6"])
I(c, "Is it verified at receipt that products are registered/authorised for sale in the market?", CR, "D", 3, [12], [Q], [], ["GDP 5.4.3", "AM 6"])
I(c, "Are containers failing receipt checks, including suspected falsified products, labelled, segregated, investigated and reported?", CR, "S", 3, [12, 20], [RB, QR], [], ["A7 18.7", "GDP 5.4.4"])
I(c, "Are damaged containers reported to the person responsible for quality and not issued unless quality is shown to be unaffected?", MA, "S", 3, [12, 13], [RB], [], ["A7 13.3"])
I(c, "Where sampling is done, is it by trained staff under a written plan, in controlled conditions, with sampled containers labelled and the area cleaned afterwards?", MI, "S", 3, [12], [RB], [], ["A7 12.14", "A7 12.27", "A7 12.15"])
I(c, "Are receiving areas large enough to allow cleaning of incoming containers if needed, without affecting product quality?", MI, "S", 2, [12, 5], [RB], [], ["A7 12.13", "GDP 5.5.2"])
I(c, "Are products not received if expired or with insufficient remaining shelf life?", MA, "D", 3, [12], [RB], [], ["A7 18.37"])

# ---------------- Storage and stock control ----------------
c = "Storage and stock control"
I(c, "Are products stored off the floor, away from walls and ceilings, on clean pallets/racking, with space for cleaning, ventilation and inspection?", MA, "S", 3, [13], [AS, CS], [], ["A7 12.23", "GDP 5.5.5", "AM 6"])
I(c, "Are products stored separately from other goods that could alter them and protected from light, heat, moisture and other harmful factors?", MA, "S", 3, [13], [AS, CS], [], ["GDP 5.5.1", "AM 6"])
I(c, "Is stock rotated on a first-expired, first-out (FEFO) basis, with exceptions documented?", MA, "S", 3, [13], [AS, CS], [], ["A7 12.30", "GDP 5.5.4", "AM 6"])
I(c, "Are handling and storage controlled to prevent contamination, mix-ups and cross-contamination?", MA, "S", 3, [13], [AS, CS], [], ["A7 12.29", "A7 18.9", "GDP 5.5.5"])
I(c, "Are batch and product identity maintained throughout storage, with labels legible?", MA, "S", 3, [13], [AS, CS], [], ["A7 18.14", "A7 18.15"])
I(c, "Are stock records maintained, updated after each operation, and periodically reconciled with physical stock?", MA, "D", 3, [13, 10], [Q], [], ["A7 13.1", "GDP 5.5.7", "AM 6"])
I(c, "Are stock discrepancies investigated for root cause, documented, CAPA taken and reported to the authority where required (e.g. controlled drugs, suspected theft)?", MA, "D", 3, [13], [Q], [], ["A7 13.2", "GDP 5.5.7", "AM 6"])
I(c, "Is stock regularly checked for products near expiry, and are expired or short-dated products removed immediately from saleable stock and segregated?", MA, "S", 3, [13], [AS, CS, QR], [], ["A7 13.4", "GDP 5.5.6", "AM 6"])
I(c, "Are broken or damaged items withdrawn from usable stock and stored separately?", MI, "S", 3, [13], [QR], [], ["A7 12.32"])
I(c, "Are controlled drug stock registers kept up to date and reconciled, with access limited to authorised persons?", CR, "S", 3, [13], [CH], [5], ["A7 12.31", "GDP 3.2.5", "AM 6"])

c = "Destruction"
I(c, "Are products for destruction identified, labelled, segregated and handled under a written procedure?", MA, "S", 3, [18], [QR], [], ["GDP 5.6.1", "AM 6"])
I(c, "Is destruction carried out in line with national and international requirements (environmental, controlled drug witnessing) with certificates of destruction?", MA, "D", 3, [18], [Q], [], ["GDP 5.6.2", "A7 9.7"])
I(c, "Are records of destroyed products kept for the defined period?", MI, "D", 3, [18, 10], [Q], [], ["GDP 5.6.3", "A7 9.8"])

# ---------------- Picking, dispatch and supply ----------------
c = "Picking and dispatch"
I(c, "Are controls in place to ensure the correct product and batch is picked (e.g. barcode scanning, second check)?", MA, "S", 4, [14], [DP], [], ["GDP 5.7", "AM 6"])
I(c, "Is remaining shelf life checked at picking so products are not supplied expired or too close to expiry for use?", MA, "S", 4, [14], [DP], [], ["GDP 5.7", "A7 18.37"])
I(c, "Is dispatch performed under detailed written procedures?", MI, "D", 4, [14], [Q], [], ["A7 18.31"])
I(c, "Is each supply accompanied by a delivery document showing date, product name and dosage form, batch and expiry, quantity, supplier and consignee names and addresses, and transport/storage conditions?", MA, "D", 4, [14, 10], [Q, DP], [], ["GDP 5.8", "A7 18.34", "AM 6"])
I(c, "Do dispatch records allow traceability of each batch to customers, to support recall and investigation of falsified products?", CR, "D", 4, [14, 19], [Q], [], ["A7 18.35", "A7 18.16"])
I(c, "Are vehicles and containers loaded on a last-in, first-out basis according to delivery sequence, avoiding damage?", MI, "S", 4, [14, 15], [DP, VT], [], ["A7 18.36"])
I(c, "Are cold chain consignments packed in a temperature-controlled area or within a defined time, using the qualified packing configuration?", CR, "S", 4, [14, 16], [DP, CS], COLD, ["A9 6.9", "GDP 9.4.3"])
I(c, "Are data loggers or indicators packed with cold chain shipments recorded at dispatch?", MA, "S", 4, [14, 6], [DP], COLD, ["A9 8.3.1"])

# ---------------- Transportation ----------------
c = "Transportation"
I(c, "Has responsibility for transport been defined (own fleet or outsourced) and, where it differs from ownership, documented?", MA, "D", 4, [15, 21], [Q], [], ["AM 10", "GDP 9.2.9"])
I(c, "Is there a risk-based transport plan (route risk assessment) showing where temperature control and monitoring are needed, including seasonal variation?", MA, "D", 4, [15, 2], [Q], [], ["GDP 9.1.2", "GDP 9.2.5", "AM 10"])
I(c, "Can the distributor demonstrate that products were not exposed to conditions compromising quality during transport (temperature records for shipments)?", CR, "D", 4, [15, 6], [Q], [], ["GDP 9.1.2", "A7 18.25", "AM 10"])
I(c, "Are label storage conditions maintained during transport, within defined limits?", CR, "S", 4, [15, 6], [VT], [], ["GDP 9.2.1", "A7 18.13"])
I(c, "Are transport routes profiled and qualified for ambient extremes for cold chain shipments?", MA, "D", 4, [15, 9], [Q], COLD, ["A9 6.3", "GDP 9.2.5"])
I(c, "Are vehicles suitable, clean, with sufficient space, and equipped to protect products from heat, cold, light, moisture, contamination and pests?", MA, "S", 4, [15], [VT], [8], ["A7 18.18", "A7 18.19", "GDP 9.2.3", "AM 10"])
I(c, "Are there written procedures for operation, maintenance, cleaning and safety of vehicles and equipment, with cleaning agents that do not affect products?", MI, "D", 4, [15], [Q], [8], ["A7 18.22", "A7 18.23", "GDP 9.2.4"])
I(c, "Are dedicated vehicles used where possible, or procedures in place for non-dedicated vehicles; are defective vehicles taken out of service?", MI, "D", 4, [15], [Q], [8], ["A7 18.21", "GDP 9.2.6"])
I(c, "Are temperature-controlled vehicles qualified and temperature mapped under representative loads and seasonal conditions, including time to excursion on unit failure?", CR, "D", 4, [15, 9], [Q], COLD + [8], ["A7 18.24", "GDP 9.4.4", "A9 6.6", "AM 10"])
I(c, "Do refrigerated vehicles have calibrated control and monitoring sensors, driver alarms and maintained refrigeration units?", MA, "S", 4, [15, 7], [VT], COLD + [8], ["A9 6.4.2", "A7 18.26a", "GDP 9.2.5"])
I(c, "Are temperature and humidity monitoring devices used in transit calibrated at regular intervals?", MA, "D", 4, [15, 7], [Q], [], ["A7 18.26a", "GDP 9.2.5"])
I(c, "Are vehicles and products secured against theft, tampering and unauthorised access (locks, seals, GPS tracking, engine kill where feasible)?", MA, "S", 4, [15], [VT], [], ["A7 18.27", "A7 18.38", "A7 18.20"])
I(c, "Do drivers carry identification and documents proving authorisation to transport the products, and do products in transit carry the required documents?", MI, "S", 4, [15], [VT], [], ["A7 18.17", "A7 18.44"])
I(c, "Are deliveries made only to the address on the delivery note and into the care of the consignee, never left at alternative locations?", MA, "D", 4, [15, 14], [Q], [], ["GDP 9.2.7"])
I(c, "Are there written procedures and designated persons for emergency or out-of-hours deliveries?", MI, "D", 4, [15], [Q], [], ["GDP 9.2.8"])
I(c, "Is time in temporary storage at hubs or transhipment points minimised and are hub storage conditions controlled?", MA, "D", 4, [15], [Q], [9], ["GDP 9.2.10", "GDP 9.2.9", "AM 10"])
I(c, "Are temperature excursions, damage and other transit incidents recorded, reported to the distributor and recipient, and investigated?", MA, "D", 4, [15, 1], [Q], [], ["GDP 9.2.2", "A7 18.43", "A7 18.40"])
I(c, "Can customers obtain, on request, evidence that products were kept within temperature conditions in transit?", MI, "D", 4, [15, 6], [Q], COLD, ["GDP 9.4.5"])
I(c, "Is there a theft protocol and are additional delivery controls applied for narcotics and psychotropics?", CR, "D", 4, [15], [Q], [5], ["GDP 9.4.1", "A7 18.41"])
I(c, "Are hazardous, highly active and radioactive products transported in safe, dedicated, secure containers and vehicles meeting dangerous goods rules?", CR, "S", 4, [15], [VT], [6], ["GDP 9.4.2", "A7 18.41"])
I(c, "Are rejected, recalled, returned and suspected falsified products transported securely packed, clearly labelled and with supporting documents?", MA, "S", 4, [15, 18], [VT, QR], [], ["A7 18.26b"])
I(c, "Is the procedure for delivering temperature-sensitive products and managing seasonal temperature variation written down?", MA, "D", 4, [15, 6], [Q], COLD, ["GDP 9.4.8"])

# ---------------- Containers, packaging and labelling ----------------
c = "Containers and labelling"
I(c, "Are shipping containers selected considering storage and transport requirements, load volume, expected external temperatures, maximum transit time and qualification status?", MA, "D", 4, [16], [Q], [], ["GDP 9.3.2", "AM 10"])
I(c, "Are passive containers (insulated boxes with coolant packs, PCM, dry ice) qualified for minimum and maximum loads against the route ambient profile?", CR, "D", 4, [16, 9], [Q], COLD, ["A9 6.8.3", "GDP 9.4.3", "AM 10"])
I(c, "Are containers packed exactly to the qualified configuration, with freeze-sensitive products protected from sub-zero exposure?", CR, "S", 4, [16], [DP], COLD, ["A9 6.9", "GDP 9.4.6"])
I(c, "Are cool packs conditioned (frozen, chilled or conditioned packs) under control so incompletely cooled packs are not used, with frozen and chilled packs segregated?", MA, "S", 4, [16, 6], [CS, DP], COLD, ["GDP 9.4.7", "AM 10"])
I(c, "Do cool packs not contact products directly, and are staff trained in assembly of insulated boxes?", MA, "S", 4, [16], [DP], COLD, ["GDP 9.4.6"])
I(c, "Are shipping containers labelled with handling and storage requirements, precautions, contents, source and safety symbols as appropriate?", MI, "S", 4, [16], [DP], [], ["GDP 9.3.3", "A7 18.28"])
I(c, "Are special precautions taken for dry ice and liquid nitrogen (safety, labelling, effect on product, dangerous goods rules)?", MA, "S", 4, [16], [DP], [4, 6], ["A7 18.29"])
I(c, "Is there a written procedure for handling damaged or broken shipping containers, with extra care for toxic or hazardous contents?", MI, "D", 4, [16], [Q], [], ["A7 18.30"])

# ---------------- Complaints ----------------
c = "Complaints"
I(c, "Is there a written complaints procedure and a designated person responsible for handling complaints?", MA, "D", 1, [17], [Q], [], ["A7 8.1", "GDP 6.2.3", "AM 7"])
I(c, "Are all complaints recorded in a log with full details, with quality complaints distinguished from distribution complaints?", MA, "D", 1, [17], [Q], [], ["A7 8.2", "A7 8.4", "GDP 6.2.1", "AM 7"])
I(c, "Are quality complaints passed to the manufacturer/MAH without delay?", MA, "D", 1, [17], [Q], [], ["A7 8.1", "GDP 6.2.1"])
I(c, "Are complaints investigated for root cause, with impact on other batches considered and CAPA taken?", MA, "D", 1, [17], [Q], [], ["A7 8.2", "GDP 6.2.2", "GDP 6.2.4"])
I(c, "Are complaints that indicate quality defects or falsification escalated to the authority and, where appropriate, lead to recall?", CR, "D", 1, [17, 19], [Q], [], ["A7 8.3", "A7 8.6", "GDP 6.2.4", "AM 7"])
I(c, "Are investigation outcomes shared with relevant parties and complaints formally closed?", MI, "D", 1, [17], [Q], [], ["A7 8.5", "AM 7"])

# ---------------- Returns ----------------
c = "Returns"
I(c, "Is there a written, risk-based returns procedure stating accepted sources, assessment method and responsibilities, with a returns log?", MA, "D", 3, [18], [Q], [], ["A7 9.1", "A7 9.5", "GDP 6.3.1", "AM 7"])
I(c, "Are returned products quarantined on receipt, clearly labelled, kept at required storage conditions and protected from distribution until a decision is made?", CR, "S", 3, [18], [QR], [], ["A7 9.2", "AM 7"])
I(c, "Are returns restocked only when all conditions are met: unopened and undamaged, in date, not recalled, returned within an acceptable time, proper storage demonstrated, examined by an authorised person, evidence of supply and no suspicion of falsification?", CR, "D", 3, [18], [Q], [], ["GDP 6.3.2", "A7 9.3", "A7 9.4"])
I(c, "Are temperature-sensitive returns restocked only with documented evidence that the cold chain was maintained throughout (delivery, storage at customer, packing, collection, transport, return to cold store)?", CR, "D", 3, [18, 6], [Q], COLD, ["GDP 6.3.3", "A9 8.6.1", "AM 7"])
I(c, "Is the decision to return products to saleable stock approved by the responsible person?", MA, "D", 3, [18, 4], [Q], [], ["GDP 2.3.5", "A7 9.5"])
I(c, "Are returned products placed so that FEFO is maintained?", MI, "S", 3, [18, 13], [AS, CS], [], ["GDP 6.3.4", "AM 7"])
I(c, "Are recovered stolen products prevented from returning to saleable stock?", MA, "D", 3, [18, 20], [Q], [], ["GDP 6.3.5"])
I(c, "Are rejected products handled and transported safely under authorised procedures, and disposed of without environmental harm?", MA, "D", 3, [18], [Q], [], ["A7 9.6", "A7 9.7", "A7 12.18"])
I(c, "Are records of returned, rejected and destroyed products kept?", MI, "D", 3, [18, 10], [Q], [], ["A7 9.8"])

# ---------------- Recalls ----------------
c = "Recalls"
I(c, "Is there a written recall procedure meeting national requirements, with defined roles and the ability to start at any time, including out of hours?", CR, "D", 1, [19], [Q], [], ["A7 10.1", "GDP 6.5.5", "AM 7"])
I(c, "Is the recall procedure's effectiveness challenged at least annually (e.g. mock recall) and updated as needed?", MA, "D", 1, [19], [Q], [], ["A7 10.2", "GDP 6.5.4", "AM 7"])
I(c, "Are distribution records readily accessible to recall staff, with customer contact details (including out-of-hours), batches and quantities, including exports and samples?", CR, "D", 1, [19, 10], [Q], [], ["A7 10.7", "GDP 6.5.8", "GDP 6.5.1"])
I(c, "Are customers informed promptly with clear instructions, and the manufacturer/MAH and authority informed, including authorities in importing countries?", CR, "D", 1, [19], [Q], [], ["A7 10.3", "A7 10.4", "A7 10.6", "GDP 6.5.2", "GDP 6.5.3"])
I(c, "Are recalled products segregated, secured, clearly labelled and kept under suitable storage conditions pending return to the MAH or destruction?", CR, "S", 3, [19], [QR], [], ["A7 10.5", "AM 7"])
I(c, "Is recall progress recorded and a final report issued reconciling quantities delivered and recovered?", MA, "D", 1, [19], [Q], [], ["A7 10.8", "GDP 6.5.9", "GDP 6.5.7"])
I(c, "Are current recalls and rapid alerts checked and acted upon, with recall instructions approved by the authority where required followed?", MA, "D", 1, [19], [Q], [], ["GDP 6.5.6", "AM 7"])

# ---------------- Substandard and falsified products ----------------
c = "Falsified products"
I(c, "Does the quality system include procedures to identify and handle suspected substandard and falsified products?", CR, "D", 1, [20], [Q], [], ["A7 20.1", "A7 8.6", "AM 7"])
I(c, "Is sale and distribution of suspected falsified products suspended immediately, and are the authority and MAH informed immediately?", CR, "D", 1, [20], [Q], [], ["GDP 6.4.1", "GDP 6.4.2", "A7 20.2"])
I(c, "Are suspected or confirmed falsified products physically segregated in a secure, labelled, dedicated area with controlled access?", CR, "S", 3, [20], [QR], [], ["A7 20.3", "GDP 6.4.3"])
I(c, "Are investigation records kept, and are confirmed falsified products prevented from re-entering the supply chain, with samples retained and disposal documented?", CR, "D", 1, [20], [Q], [], ["A7 20.4", "GDP 6.4.4"])
I(c, "Has a risk assessment identified products at higher risk of falsification, and is vigilance applied to them?", MA, "D", 1, [20, 2], [Q], [], ["AM 7"])
I(c, "For wholesale-to-wholesale trading, is there an audit trail for high-risk purchases (ownership vs physical movement, dispatch vs receipt documents, unusual discounts)?", MA, "D", 3, [20, 11], [Q], [], ["AM 7", "GDP 5.2.4"])
I(c, "Are unsolicited low-price offers and unusual approaches reported to the competent authority?", MA, "D", 1, [20], [Q], [], ["AM 7"])
I(c, "Are returns checked at receipt for signs of falsification?", MA, "S", 3, [20, 18], [QR], [], ["AM 7", "GDP 6.3.2"])

# ---------------- Outsourced activities ----------------
c = "Outsourced activities"
I(c, "Are outsourced storage, transport or other GDP activities carried out only by appropriately authorised parties under a written contract?", CR, "D", 1, [21], [Q], [9], ["A7 19.1", "GDP 7.1", "AM 8"])
I(c, "Does the contract or quality agreement define each party's responsibilities and interfaces, GSP/GDP compliance, falsified product prevention, training and audit rights?", MA, "D", 1, [21], [Q], [9], ["A7 19.2", "GDP 7.1", "AM 8"])
I(c, "Was the contract acceptor assessed (audit, documents, licence) before contracting, and is it audited after changes and at risk-based intervals?", MA, "D", 1, [21], [Q], [9], ["A7 19.3", "GDP 7.2.2", "AM 8"])
I(c, "Has the contract giver provided the acceptor with all product-specific information (storage conditions, hazards, cold chain needs)?", MA, "D", 1, [21], [Q], [9], ["A7 19.4", "GDP 7.2.3"])
I(c, "Does the contract acceptor have adequate premises, equipment, vehicles, procedures, knowledge and competent staff?", MA, "D", 1, [21], [Q], [9], ["A7 19.5", "GDP 7.3.2"])
I(c, "Is sub-contracting prohibited without the contract giver's prior written approval and audit of the third party?", MA, "D", 1, [21], [Q], [9], ["A7 19.2", "GDP 7.3.3", "AM 8"])
I(c, "Does the contract acceptor report to the giver any information that may affect product quality (excursions, damage, incidents)?", MA, "D", 1, [21], [Q], [9], ["GDP 7.3.5", "GDP 7.3.4", "A7 19.6"])
I(c, "Is the performance of contract acceptors monitored (KPIs, deviations, temperature data) and are improvements implemented?", MI, "D", 1, [21], [Q], [9], ["GDP 1.3", "AM 8"])
I(c, "Are third-party carriers informed of the transport conditions, and are their hubs and temperature control covered by the contract?", MA, "D", 4, [21, 15], [Q], [9], ["GDP 9.2.9"])

# ---------------- Self-inspection ----------------
c = "Self-inspection"
I(c, "Is there a self-inspection procedure and an annual programme covering all GSP/GDP aspects?", MA, "D", 1, [22], [Q], [], ["A7 11.1", "A7 11.2", "GDP 8.2.1", "AM 9"])
I(c, "Are self-inspections conducted as scheduled by impartial, competent, designated staff (external audits supplementing but not replacing them)?", MA, "D", 1, [22], [Q], [], ["A7 11.3", "GDP 8.2.2", "AM 9"])
I(c, "Are all observations recorded in a report provided to management and relevant staff?", MI, "D", 1, [22], [Q], [], ["A7 11.4", "GDP 8.2.3"])
I(c, "Are causes of self-inspection deficiencies determined, CAPA documented and followed up, and effectiveness verified within a set time?", MA, "D", 1, [22], [Q], [], ["A7 11.5", "GDP 8.2.3", "AM 9"])

# ---------------- Import, export, repackaging ----------------
c = "Import, export and repackaging"
I(c, "Are import and export carried out under national law and international guidance, with written procedures?", MA, "D", 4, [23], [Q], [7], ["GDP 5.9.1", "AM 6"])
I(c, "Are counterparties in other countries verified as authorised to trade under their national law, and import permits obtained before distribution?", CR, "D", 4, [23, 11], [Q], [7], ["GDP 5.9.2", "A7 18.32"])
I(c, "Are goods held in free zones or bonded warehouses stored under GDP, and are export-only goods prevented from entering the domestic market?", MA, "S", 3, [23], [AS], [7], ["GDP 5.9.1"])
I(c, "Are imported cold chain consignments (e.g. vaccines by air) received with documented temperature history, and are port/customs delays and clearance conditions controlled?", CR, "D", 4, [23, 6], [Q], [7, 2, 3, 4], ["A7 12.16", "A9 8.2.1", "A7 4.1"])
I(c, "Is repackaging or relabelling done only by authorised entities in line with GMP, and is it justified?", CR, "D", 1, [23], [Q], [10], ["A7 18.11"])
I(c, "Is original packaging disposed of under control to prevent reuse in falsification?", MA, "S", 3, [23, 20], [QR], [10], ["A7 18.12"])
