#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

// --- Config ---

const CHURNZERO_BASE_URL = process.env.CHURNZERO_BASE_URL; // e.g. https://yourcompany.us1app.churnzero.net
const CHURNZERO_API_KEY = process.env.CHURNZERO_API_KEY;
const CHURNZERO_USERNAME = process.env.CHURNZERO_USERNAME ?? "api"; // some instances use "api" as default

if (!CHURNZERO_BASE_URL || !CHURNZERO_API_KEY) {
  console.error(
    "Missing required env vars: CHURNZERO_BASE_URL and CHURNZERO_API_KEY"
  );
  process.exit(1);
}

const baseUrl = CHURNZERO_BASE_URL.replace(/\/+$/, "") + "/public/v1";
const authHeader =
  "Basic " +
  Buffer.from(`${CHURNZERO_USERNAME}:${CHURNZERO_API_KEY}`).toString("base64");

// --- Helpers ---

async function czFetch(entity: string, params: Record<string, string> = {}) {
  const url = new URL(`${baseUrl}/${entity}`);
  for (const [k, v] of Object.entries(params)) {
    if (v) url.searchParams.set(k, v);
  }

  const res = await fetch(url.toString(), {
    headers: { Authorization: authHeader, Accept: "application/json" },
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`ChurnZero API ${res.status}: ${body}`);
  }

  return res.json();
}

function formatResult(data: unknown): string {
  return JSON.stringify(data, null, 2);
}

// --- Server ---

const server = new McpServer({
  name: "churnzero",
  version: "1.0.0",
});

// List accounts
server.tool(
  "list_accounts",
  "List ChurnZero accounts. Supports OData filtering, field selection, and pagination.",
  {
    filter: z
      .string()
      .optional()
      .describe(
        'OData $filter expression, e.g. "IsActive eq true" or "Name eq \'Acme\'"'
      ),
    select: z
      .string()
      .optional()
      .describe(
        "Comma-separated fields to return, e.g. Id,Name,ChurnScore,NextRenewalDate"
      ),
    top: z
      .number()
      .optional()
      .default(25)
      .describe("Max records to return (default 25)"),
    skip: z.number().optional().describe("Records to skip for pagination"),
    orderby: z
      .string()
      .optional()
      .describe('OData $orderby, e.g. "Name asc" or "NextRenewalDate desc"'),
  },
  async ({ filter, select, top, skip, orderby }) => {
    const data = await czFetch("Account", {
      $filter: filter ?? "",
      $select: select ?? "",
      $top: String(top ?? 25),
      $skip: skip != null ? String(skip) : "",
      $orderby: orderby ?? "",
    });
    return { content: [{ type: "text", text: formatResult(data) }] };
  }
);

// Get single account
server.tool(
  "get_account",
  "Get a single ChurnZero account by ID or external ID.",
  {
    id: z.string().optional().describe("ChurnZero internal Account ID"),
    externalId: z.string().optional().describe("Account external ID"),
    select: z.string().optional().describe("Comma-separated fields to return"),
  },
  async ({ id, externalId, select }) => {
    let path: string;
    if (id) {
      path = `Account(${id})`;
    } else if (externalId) {
      path = `Account(AccountExternalId='${externalId}')`;
    } else {
      return {
        content: [
          { type: "text", text: "Error: provide either id or externalId" },
        ],
        isError: true,
      };
    }
    const data = await czFetch(path, { $select: select ?? "" });
    return { content: [{ type: "text", text: formatResult(data) }] };
  }
);

// List contacts
server.tool(
  "list_contacts",
  "List ChurnZero contacts. Supports OData filtering, field selection, and pagination.",
  {
    filter: z
      .string()
      .optional()
      .describe('OData $filter, e.g. "Email eq \'john@acme.com\'"'),
    select: z
      .string()
      .optional()
      .describe("Comma-separated fields, e.g. Id,FirstName,LastName,Email"),
    top: z.number().optional().default(25).describe("Max records (default 25)"),
    skip: z.number().optional().describe("Records to skip"),
    orderby: z.string().optional().describe("OData $orderby expression"),
  },
  async ({ filter, select, top, skip, orderby }) => {
    const data = await czFetch("Contact", {
      $filter: filter ?? "",
      $select: select ?? "",
      $top: String(top ?? 25),
      $skip: skip != null ? String(skip) : "",
      $orderby: orderby ?? "",
    });
    return { content: [{ type: "text", text: formatResult(data) }] };
  }
);

// Get single contact
server.tool(
  "get_contact",
  "Get a single ChurnZero contact by ID or external ID.",
  {
    id: z.string().optional().describe("ChurnZero internal Contact ID"),
    externalId: z.string().optional().describe("Contact external ID"),
    accountExternalId: z
      .string()
      .optional()
      .describe("Account external ID (required with contact externalId)"),
    select: z.string().optional().describe("Comma-separated fields to return"),
  },
  async ({ id, externalId, accountExternalId, select }) => {
    let path: string;
    if (id) {
      path = `Contact(${id})`;
    } else if (externalId && accountExternalId) {
      path = `Contact(AccountExternalId='${accountExternalId}',ContactExternalId='${externalId}')`;
    } else {
      return {
        content: [
          {
            type: "text",
            text: "Error: provide id, or both externalId and accountExternalId",
          },
        ],
        isError: true,
      };
    }
    const data = await czFetch(path, { $select: select ?? "" });
    return { content: [{ type: "text", text: formatResult(data) }] };
  }
);

// List churn scores
server.tool(
  "list_churn_scores",
  "List ChurnZero churn/health scores.",
  {
    filter: z.string().optional().describe("OData $filter expression"),
    select: z.string().optional().describe("Comma-separated fields"),
    top: z.number().optional().default(25).describe("Max records (default 25)"),
    skip: z.number().optional().describe("Records to skip"),
  },
  async ({ filter, select, top, skip }) => {
    const data = await czFetch("ChurnScore", {
      $filter: filter ?? "",
      $select: select ?? "",
      $top: String(top ?? 25),
      $skip: skip != null ? String(skip) : "",
    });
    return { content: [{ type: "text", text: formatResult(data) }] };
  }
);

// List segments
server.tool(
  "list_segments",
  "List ChurnZero segments.",
  {
    filter: z.string().optional().describe("OData $filter expression"),
    select: z.string().optional().describe("Comma-separated fields"),
    top: z.number().optional().default(25).describe("Max records (default 25)"),
  },
  async ({ filter, select, top }) => {
    const data = await czFetch("Segment", {
      $filter: filter ?? "",
      $select: select ?? "",
      $top: String(top ?? 25),
    });
    return { content: [{ type: "text", text: formatResult(data) }] };
  }
);

// Generic OData query (escape hatch for any entity)
server.tool(
  "query",
  "Run a raw OData query against any ChurnZero entity. Use this for entities not covered by other tools (e.g. Task, Opportunity, SurveyResponse, CustomTable).",
  {
    entity: z
      .string()
      .describe(
        "OData entity name, e.g. Account, Contact, Task, Opportunity, SurveyResponse, ChurnScoreCalculation"
      ),
    filter: z.string().optional().describe("OData $filter"),
    select: z.string().optional().describe("OData $select"),
    expand: z.string().optional().describe("OData $expand for related entities"),
    top: z.number().optional().default(25).describe("Max records"),
    skip: z.number().optional().describe("Records to skip"),
    orderby: z.string().optional().describe("OData $orderby"),
  },
  async ({ entity, filter, select, expand, top, skip, orderby }) => {
    const data = await czFetch(entity, {
      $filter: filter ?? "",
      $select: select ?? "",
      $expand: expand ?? "",
      $top: String(top ?? 25),
      $skip: skip != null ? String(skip) : "",
      $orderby: orderby ?? "",
    });
    return { content: [{ type: "text", text: formatResult(data) }] };
  }
);

// --- Start ---

const transport = new StdioServerTransport();
await server.connect(transport);
