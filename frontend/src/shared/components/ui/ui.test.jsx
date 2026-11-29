import { ThemeProvider } from "@mui/material";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import theme from "../../../theme";
import { countByDay } from "../../utils/stats";
import DataTable from "./DataTable";
import SegmentedProgress from "./SegmentedProgress";
import StatusPill from "./StatusPill";

const columns = [
  { id: "code", accessorKey: "code", header: "Code", meta: { label: "Code", hideable: false } },
  { id: "title", accessorKey: "title", header: "Title", meta: { label: "Title" } },
  { id: "price", accessorKey: "price", header: "Price", meta: { label: "Price", mono: true, align: "right" } },
];
const data = [
  { code: "K7Q2XM", title: "Jazz night", price: "499.00" },
  { code: "P3W8LA", title: "Yoga basics", price: "–" },
];

const renderTable = (props = {}) =>
  render(
    <ThemeProvider theme={theme}>
      <DataTable tableKey="test" title="Events" columns={columns} data={data} getRowId={(r) => r.code} {...props} />
    </ThemeProvider>,
  );

describe("DataTable", () => {
  beforeEach(() => localStorage.clear());

  it("renders rows and a column count", () => {
    renderTable();
    expect(screen.getByText("Jazz night")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /columns/i })).toHaveTextContent("3/3");
  });

  it("hides a column from the column picker and remembers it", async () => {
    const { unmount } = renderTable();
    await userEvent.click(screen.getByRole("button", { name: /columns/i }));
    await userEvent.click(screen.getByRole("checkbox", { name: "Show Title" }));
    await userEvent.keyboard("{Escape}");

    expect(screen.queryByText("Jazz night")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /columns/i })).toHaveTextContent("2/3");

    unmount();
    renderTable(); // same tableKey -> preference restored from localStorage
    expect(screen.queryByText("Jazz night")).not.toBeInTheDocument();
  });

  it("can't hide a column marked hideable: false", async () => {
    renderTable();
    await userEvent.click(screen.getByRole("button", { name: /columns/i }));
    expect(screen.getByRole("checkbox", { name: "Show Code" })).toBeDisabled();
  });

  it("switches density and resets everything", async () => {
    renderTable();
    await userEvent.click(screen.getByRole("button", { name: "Compact" }));
    expect(screen.getByText(/· Compact ·/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByRole("button", { name: "Reset done" })).toBeInTheDocument();
    expect(screen.getByText(/· Normal ·/)).toBeInTheDocument();
  });

  it("shows the empty state when there are no rows", () => {
    renderTable({ data: [], empty: <p>No events yet</p> });
    expect(screen.getByText("No events yet")).toBeInTheDocument();
  });

  it("calls onSortingChange when a sortable header is clicked", async () => {
    let sorting = [];
    renderTable({ sorting, onSortingChange: (u) => { sorting = typeof u === "function" ? u(sorting) : u; } });
    const header = screen.getByRole("columnheader", { name: /title/i });
    await userEvent.click(within(header).getByRole("button"));
    expect(sorting).toEqual([{ id: "title", desc: false }]);
  });
});

describe("small components", () => {
  it("status pill always shows its text", () => {
    render(<ThemeProvider theme={theme}><StatusPill variant="solid">Cancelled</StatusPill></ThemeProvider>);
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
  });

  it("segmented progress labels passed checks", () => {
    render(<ThemeProvider theme={theme}><SegmentedProgress segments={["passed", "failed", "passed", "pending"]} /></ThemeProvider>);
    expect(screen.getByRole("img", { name: "2 of 4 checks" })).toBeInTheDocument();
  });
});

describe("countByDay", () => {
  it("buckets items into the last N days, ignoring older ones", () => {
    const now = new Date(2026, 10, 29, 12);
    const items = [
      { createdAt: new Date(2026, 10, 29, 9).toISOString() },
      { createdAt: new Date(2026, 10, 29, 10).toISOString() },
      { createdAt: new Date(2026, 10, 27, 10).toISOString() },
      { createdAt: new Date(2026, 9, 1).toISOString() },
    ];
    const days = countByDay(items, 7, now);
    expect(days).toHaveLength(7);
    expect(days[6].value).toBe(2);
    expect(days[4].value).toBe(1);
    expect(days.reduce((s, d) => s + d.value, 0)).toBe(3);
  });
});
