# Synthetic Customer Dataset (1,000 Records)

This directory contains a synthetic customer dataset of 1,000 records formatted for e-commerce, CRM, and database seeding workflows (such as Medusa.js). The dataset is provided in both CSV and JSON formats.

## Files

| File Name | Format | Records | Description |
| :--- | :--- | :--- | :--- |
| `medusa_synthetic_customers_1k.csv` | CSV | 1,000 | Comma-separated values file with a header row. |
| `customers_1000.json` | JSON | 1,000 | Array of JSON objects representing customer records. |

## Schema

Both files share the same 8 fields with no missing or null values:

| Field | Type | Description | Example |
| :--- | :--- | :--- | :--- |
| `customer_id` | `string` | Unique synthetic identifier (`cust_syn_0001` – `cust_syn_1000`). | `"cust_syn_0001"` |
| `first_name` | `string` | Customer's first name. | `"Angel"` |
| `last_name` | `string` | Customer's last name. | `"Phạm"` |
| `email` | `string` | Synthetic email address (`@example.com` or `@testmail.io`). | `"syn.user.0001@example.com"` |
| `phone` | `string` | Synthetic phone number with country prefix. | `"+95913356886"` |
| `address_1` | `string` | Primary street address. | `"181 Johnson Course"` |
| `postal_code` | `string` / `int` | 5-digit postal/ZIP code (stored as string in JSON, integer in CSV). | `"24592"` |
| `country_code` | `string` | 2-letter ISO country code (`mm`, `us`, or `vn`). | `"mm"` |

## Data Distribution

The 1,000 records are evenly distributed across three country codes:

- **Myanmar (`mm`)**: 341 records
- **United States (`us`)**: 330 records
- **Vietnam (`vn`)**: 329 records

## Usage

### Python (pandas)

```python
import pandas as pd

# Load CSV
df_csv = pd.read_csv("medusa_synthetic_customers_1k.csv", dtype={"postal_code": str})

# Load JSON
df_json = pd.read_json("customers_1000.json", dtype={"postal_code": str})