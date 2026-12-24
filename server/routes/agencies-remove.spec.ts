import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: {
    id: "user-1",
    email: "agency@example.com",
    phone: "",
    user_metadata: { role: "agency" },
    app_metadata: {},
  } as any,
  agency: {
    id: "ag-1",
    agency_code: "AGN-TEST",
    user_id: "user-1",
    name: "Test Agency",
    email: "agency@example.com",
    phone: "",
  } as any,
  workers: [] as any[],
  updateError: null as any,
}));

vi.mock("../lib/supabase", () => {
  const from = (table: string) => {
    let updatePayload: any = null;
    let inIds: string[] | null = null;
    let mode: "select" | "update" = "select";
    let filters: Record<string, any> = {};
    let orQuery = "";

    const api: any = {
      select() {
        return api;
      },
      eq(column: string, value: any) {
        filters[column] = value;
        return api;
      },
      or(query: string) {
        orQuery = query;
        return api;
      },
      maybeSingle: async () => {
        if (table === "agencies") {
          if (orQuery) {
            const parts = orQuery.split(",");
            const match = parts.some((part) => {
              const [column, , value] = part.split(".");
              return String(state.agency?.[column] ?? "") === value;
            });
            return { data: match ? state.agency : null, error: null };
          }
          const data =
            state.agency && state.agency.user_id === filters.user_id
              ? state.agency
              : null;
          return { data, error: null };
        }
        return { data: null, error: null };
      },
      single: async () => ({ data: null, error: null }),
      update(payload: any) {
        updatePayload = payload;
        mode = "update";
        return api;
      },
      in(_column: string, ids: string[]) {
        inIds = ids.map(String);
        return api;
      },
      then(resolve: any, reject: any) {
        if (table === "workers" && mode === "update") {
          if (state.updateError) {
            return Promise.resolve({
              data: null,
              error: state.updateError,
            }).then(resolve, reject);
          }
          const updated: any[] = [];
          state.workers = state.workers.map((worker) => {
            if (inIds?.includes(String(worker.id))) {
              const next = { ...worker, ...updatePayload };
              updated.push({ id: next.id });
              return next;
            }
            return worker;
          });
          return Promise.resolve({ data: updated, error: null }).then(
            resolve,
            reject,
          );
        }
        if (table === "workers") {
          return Promise.resolve({
            data: state.workers.map((worker) => ({ ...worker })),
            error: null,
          }).then(resolve, reject);
        }
        return Promise.resolve({ data: [], error: null }).then(resolve, reject);
      },
    };
    return api;
  };

  return {
    supabase: {
      auth: {
        getUser: async () => ({ data: { user: state.user }, error: null }),
      },
      from,
    },
  };
});

vi.mock("../lib/registered-workers", () => ({
  readRegisteredWorkers: async () => [],
}));

import { handleRemoveWorkerFromAgency } from "./agencies";

const makeReq = (body: any, withAuth = true) =>
  ({
    headers: withAuth ? { authorization: "Bearer test-token" } : {},
    body,
  }) as any;

const makeRes = () => {
  const res: any = { statusCode: 200, body: null };
  res.status = (code: number) => {
    res.statusCode = code;
    return res;
  };
  res.json = (body: any) => {
    res.body = body;
    return res;
  };
  return res;
};

describe("handleRemoveWorkerFromAgency", () => {
  beforeEach(() => {
    state.workers = [
      { id: "w-1", phone: "+91 8825551402", agency_id: "AGN-TEST" },
      { id: "w-2", phone: "+91 9000000000", agency_id: "AGN-OTHER" },
    ];
    state.updateError = null;
  });

  it("unlinks a formatted-phone worker in the caller's agency", async () => {
    const req = makeReq({
      workerId: "stale-id",
      phone: "+91 8825551402",
    });
    const res = makeRes();

    await handleRemoveWorkerFromAgency(req, res, vi.fn());

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.removedCount).toBe(1);
    expect(
      state.workers.find((w) => w.id === "w-1").agency_id,
    ).toBeNull();
    expect(state.workers.find((w) => w.id === "w-2").agency_id).toBe(
      "AGN-OTHER",
    );
  });

  it("refuses to remove a worker from another agency", async () => {
    const req = makeReq({ workerId: "w-2", phone: "9000000000" });
    const res = makeRes();

    await handleRemoveWorkerFromAgency(req, res, vi.fn());

    expect(res.statusCode).toBe(404);
    expect(state.workers.find((w) => w.id === "w-2").agency_id).toBe(
      "AGN-OTHER",
    );
  });

  it("surfaces database update failures instead of reporting success", async () => {
    state.updateError = { message: "permission denied for table workers" };
    const req = makeReq({ workerId: "w-1", phone: "8825551402" });
    const res = makeRes();

    await handleRemoveWorkerFromAgency(req, res, vi.fn());

    expect(res.statusCode).toBe(502);
    expect(res.body.message).toContain("permission denied");
    expect(state.workers.find((w) => w.id === "w-1").agency_id).toBe(
      "AGN-TEST",
    );
  });

  it("rejects unauthenticated requests", async () => {
    const req = makeReq({ workerId: "w-1" }, false);
    const res = makeRes();

    await handleRemoveWorkerFromAgency(req, res, vi.fn());

    expect(res.statusCode).toBe(401);
  });
});
