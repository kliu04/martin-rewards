import { Buffer } from "node:buffer";
import { PKPass } from "passkit-generator";
import { PASS_TYPE_ID } from "./constants.ts";
import { requireEnv } from "./env.ts";
import { PassJSON } from "./passTypes.ts";

import type { Tables } from "./database.types.ts";

type Customer = Tables<"customers">;

type PassFile =
  | "icon.png"
  | "icon@2x.png"
  | "icon@3x.png"
  | "logo.png"
  | "logo@2x.png"
  | "logo@3x.png"
  | "pass.json";

type PassFiles = Record<PassFile, Buffer>;

const webServiceURL = `${requireEnv("SUPABASE_URL")}/functions/v1/apple-wallet`;

const images = {
  "icon.png": await readAsset("icon.png"),
  "icon@2x.png": await readAsset("icon@2x.png"),
  "icon@3x.png": await readAsset("icon@3x.png"),
  "logo.png": await readAsset("logo.png"),
  "logo@2x.png": await readAsset("logo@2x.png"),
  "logo@3x.png": await readAsset("logo@3x.png"),
};

async function readAsset(name: string): Promise<Buffer> {
  return Buffer.from(
    await Deno.readFile(new URL(`./assets/${name}`, import.meta.url)),
  );
}

function buildPassSecrets() {
  return {
    wwdr: atob(requireEnv("WWDR")),
    signerCert: atob(requireEnv("SIGNER_CERT")),
    signerKey: atob(requireEnv("SIGNER_KEY")),
  };
}

function buildPassFiles(customer: Customer): PassFiles {
  return {
    ...images,
    "pass.json": Buffer.from(JSON.stringify(buildPassJSON(customer))),
  };
}

function buildPassJSON(customer: Customer): PassJSON {
  return {
    formatVersion: 1,
    passTypeIdentifier: PASS_TYPE_ID,
    teamIdentifier: "8HCVC4VFUN", // Contained in PASS_TYPE_ID
    serialNumber: customer.id,
    organizationName: "Martin Espresso Bar",
    description: "Loyalty card for Martin Espresso Bar",
    logoText: "Martin Espresso Bar",
    backgroundColor: "rgb(255, 198, 0)",
    foregroundColor: "rgb(0, 0, 0)",
    labelColor: "rgb(60, 60, 60)",
    storeCard: {
      primaryFields: [
        { key: "stamps", label: "STAMPS", value: customer.stamps },
      ],
      secondaryFields: [
        { key: "name", label: "NAME", value: customer.name },
      ],
    },
    locations: [
      {
        "latitude": 0,
        "longitude": 0,
        "relevantText": "Welcome to Martin Espresso Bar!",
      },
    ],
    webServiceURL,
    authenticationToken: customer.auth_token,
    barcodes: [
      {
        format: "PKBarcodeFormatQR",
        message: customer.id,
        messageEncoding: "iso-8859-1",
      },
    ],
  };
}

export function buildPass(customer: Customer) {
  return new PKPass(
    buildPassFiles(customer),
    buildPassSecrets(),
  );
}
