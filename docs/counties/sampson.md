# Sampson County, NC: public sources for FieldMind

Checked 2026-12-05.

| Source | What it has | In FieldMind |
|---|---|---|
| Tax property records, sampsonlandrecords.com (Tyler iasWorld) | Per parcel: owner, mailing address, sales. **Comm Bldg Summary**: structure type, year built, area, **Heat System** (for example heat pump), **Air** (for example 1 : CENTRAL). Dwellings tab for houses. | Property sheet → **Building details: A/C, heat, year** opens `Datalet.aspx?UseSearch=no&pin=<parno>`. The statewide NC OneMap `parno` is the county PARID (e.g. 12000206001). Nothing is copied into FieldMind. |
| NC OneMap statewide parcels | Owner, mailing address, use, values, year built, sale date | Already used for owner of record, owner vs. tenant, same-owner count |
| Building Inspections (one office for the county and Autryville, Clinton, Garland, Harrells, Newton Grove, Roseboro, Salemburg, Turkey) | Building, mechanical, electrical and plumbing permits. Contractors pull their own mechanical permits, so A/C replacements are recorded. No public bulk list online; the Development Services Portal checks one permit at a time. | Not yet. Needs the records request below. |
| GIS Data Viewer (ArcGIS Experience) | Parcels and addressing | Same data as NC OneMap |
| Register of Deeds, sampsonrod.org | Deeds; a memorandum of lease confirms a tenant | Look up by hand |
| Business personal property listings (TaxScribe) | Business equipment, filed each January | Not public |

## Records request to send (mechanical permits)

Send through the county's Public Records Request page, or by email to inspections@sampsoncountync.gov.

> Under North Carolina's Public Records Act (G.S. 132), I request an electronic copy (CSV or Excel) of all **mechanical (HVAC) permits** issued by Sampson County Building Inspections for **commercial (non-residential) properties** from January 1, 2010 to today, including the jurisdictions you inspect under contract. For each permit, please include: permit number, issue date, final inspection date, site address, parcel ID, permit type and description of work (for example replace or new, number of units, tonnage if recorded), contractor name, and the owner or applicant name as recorded. If an export of the permit system is easier than a filtered list, a full export of mechanical permits is fine. Please tell me before preparing it if there is a fee.

When the file comes back: FieldMind can match each permit to a stop by parcel ID or address and show "HVAC permit 2014 · replace 2 units" on the card. Keep the file out of this repository; it names property owners and contractors. Load it on the device or through the research engine.
