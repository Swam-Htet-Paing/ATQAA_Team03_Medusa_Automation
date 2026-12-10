# Synthetic Customer Data Specification & GDPR Anonymization Rules

## Overview

This specification defines the schema, formatting constraints, and GDPR anonymization rules for synthetic customer records (such as `medusa_synthetic_customers_1k.csv`) used in performance and QA automation testing. All records are synthetically generated and must not contain real personal data.

---

## Schema & Privacy Rules

| Field Name | Data Type | Format / Constraints | GDPR Anonymization Rule |
| :--- | :--- | :--- | :--- |
| `customer_id` | String | `cust_syn_0001` to `cust_syn_1000` | Sequential synthetic identifier |
| `first_name` | String | UTF-8 string (1–50 chars) | Generated via Python Faker (no real names) |
| `last_name` | String | UTF-8 string (1–50 chars) | Generated via Python Faker |
| `email` | String | Unique RFC 5322 email | Strictly `@testmail.io` or `@example.com` |
| `phone` | String | E.164 international format (`+84...`, `+1...`, `+95...`) | Randomized dummy subscriber digits |
| `address_1` | String | Street number & street name | Synthetic street addresses |
| `postal_code` | String | 5–10 alphanumeric characters | Dummy region-matched postal codes |
| `country_code` | String | ISO 3166-1 alpha-2 (`vn`, `us`, `mm`) | Restricted to target storefront markets |

---

## Field & Compliance Guidelines

- **Identifiers (`customer_id`)**: Use zero-padded sequential synthetic IDs (`cust_syn_0001` through `cust_syn_1000`) so test runs are deterministic and traceable without exposing real database primary keys or production account IDs.
- **Names (`first_name`, `last_name`)**: Generate UTF-8 strings between 1 and 50 characters using Python `Faker` without mapping to real individuals.
- **Email Addresses (`email`)**: Ensure every record has a unique RFC 5322-compliant email address restricted exclusively to `@testmail.io` or `@example.com` so test traffic never reaches real mailboxes.
- **Phone Numbers (`phone`)**: Format numbers in E.164 international notation (including `+84`, `+1`, and `+95` prefixes) using randomized dummy subscriber digits rather than active personal or carrier-assigned numbers.
- **Street Address (`address_1`)**: Provide synthetic street numbers and street names suitable for cart and shipping address updates without referencing real residential or commercial addresses.
- **Postal Code (`postal_code`)**: Use 5–10 alphanumeric characters formatted as dummy postal codes matched to the target region.
- **Country Code (`country_code`)**: Restrict values to lowercase ISO 3166-1 alpha-2 codes (`vn`, `us`, `mm`) matching supported storefront markets.

---

## Review & Change Control

- Any modification to field names, data types, format constraints, or anonymization rules must be documented in `docs/synthetic_data_spec.md`.
- Commit updates to `docs/synthetic_data_spec.md` only after peer review by another team member.
