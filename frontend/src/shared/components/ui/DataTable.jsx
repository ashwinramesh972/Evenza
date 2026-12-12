import ArrowDownward from "@mui/icons-material/ArrowDownward";
import ArrowUpward from "@mui/icons-material/ArrowUpward";
import Check from "@mui/icons-material/Check";
import DragIndicator from "@mui/icons-material/DragIndicator";
import KeyboardArrowDown from "@mui/icons-material/KeyboardArrowDown";
import PushPin from "@mui/icons-material/PushPin";
import PushPinOutlined from "@mui/icons-material/PushPinOutlined";
import Replay from "@mui/icons-material/Replay";
import ViewColumnOutlined from "@mui/icons-material/ViewColumnOutlined";
import {
  Box,
  Button,
  Checkbox,
  IconButton,
  Menu,
  MenuItem,
  Skeleton,
  TablePagination,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from "@mui/material";
import { flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { useEffect, useMemo, useRef, useState } from "react";

import { brand, mono } from "../../../theme";

/*
 * Data table (design ref 2). Users control which columns show, their order (drag headers),
 * width (drag the right edge), pinning, and row density. All of it is remembered per table.
 *
 * columns: TanStack column defs. Extra `meta`:
 *   { label, align: "right", mono: true, hideable: false }
 * Sorting and pagination are server-side: pass `sorting`/`onSortingChange` and
 * `pagination` = { page (0-based), perPage, total, onPageChange, onPerPageChange }.
 */

const DENSITY = {
  comfortable: { row: 52, pad: 2 },
  normal: { row: 44, pad: 1.5 },
  compact: { row: 36, pad: 1 },
};
const DENSITY_LABEL = { comfortable: "Comfortable", normal: "Normal", compact: "Compact" };

function loadPrefs(key) {
  try {
    return JSON.parse(localStorage.getItem(`evenza.table.${key}`)) || null;
  } catch {
    return null;
  }
}
function savePrefs(key, prefs) {
  try {
    localStorage.setItem(`evenza.table.${key}`, JSON.stringify(prefs));
  } catch {
    /* storage can be unavailable (private mode) — preferences just won't persist */
  }
}

export default function DataTable({
  tableKey,
  eyebrow,
  title,
  columns,
  data,
  loading = false,
  getRowId,
  onRowClick,
  sorting,
  onSortingChange,
  pagination,
  empty,
  toolbarExtra,
}) {
  const defaults = useMemo(() => ({
    columnVisibility: {},
    columnOrder: columns.map((c) => c.id ?? c.accessorKey),
    columnSizing: {},
    columnPinning: { left: [columns[0].id ?? columns[0].accessorKey] },
    density: typeof window !== "undefined" && window.innerWidth < 600 ? "compact" : "normal",
  }), [columns]);

  const [prefs, setPrefs] = useState(() => ({ ...defaults, ...loadPrefs(tableKey) }));
  const [justReset, setJustReset] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [scrolled, setScrolled] = useState(false);
  const [dragId, setDragId] = useState(null);
  const [dropId, setDropId] = useState(null);
  const scrollRef = useRef(null);

  useEffect(() => savePrefs(tableKey, prefs), [tableKey, prefs]);

  const update = (field) => (updater) =>
    setPrefs((p) => ({ ...p, [field]: typeof updater === "function" ? updater(p[field]) : updater }));

  // TanStack Table returns functions the React Compiler can't memoise safely; that's expected.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns,
    getRowId,
    state: {
      columnVisibility: prefs.columnVisibility,
      columnOrder: prefs.columnOrder,
      columnSizing: prefs.columnSizing,
      columnPinning: prefs.columnPinning,
      sorting: sorting ?? [],
    },
    onColumnVisibilityChange: update("columnVisibility"),
    onColumnOrderChange: update("columnOrder"),
    onColumnSizingChange: update("columnSizing"),
    onColumnPinningChange: update("columnPinning"),
    onSortingChange,
    manualSorting: true,
    enableSorting: !!onSortingChange,
    enableColumnResizing: true,
    columnResizeMode: "onChange",
    defaultColumn: { size: 150, minSize: 72, maxSize: 600 },
    getCoreRowModel: getCoreRowModel(),
  });

  const d = DENSITY[prefs.density];
  const allLeaf = table.getAllLeafColumns();
  const visibleCount = allLeaf.filter((c) => c.getIsVisible()).length;

  const reset = () => {
    setPrefs(defaults);
    setJustReset(true);
    setTimeout(() => setJustReset(false), 1500);
  };

  const moveColumn = (from, to) => {
    if (!from || !to || from === to) return;
    const order = [...table.getState().columnOrder];
    const fi = order.indexOf(from);
    const ti = order.indexOf(to);
    order.splice(fi, 1);
    order.splice(ti, 0, from);
    table.setColumnOrder(order);
  };

  const pinStyle = (column, isHeader) => {
    if (column.getIsPinned() !== "left") return {};
    const isLast = column.getIsLastColumn("left");
    return {
      position: "sticky",
      left: column.getStart("left"),
      zIndex: isHeader ? 3 : 1,
      bgcolor: isHeader ? "ev.sunken" : "ev.surface",
      ...(isLast && scrolled && { boxShadow: "6px 0 12px -6px rgba(17,19,24,.18)" }),
    };
  };

  const cellBase = (column) => ({
    px: d.pad,
    textAlign: column.columnDef.meta?.align ?? "left",
    fontFamily: column.columnDef.meta?.mono ? mono : undefined,
    fontSize: column.columnDef.meta?.mono ? 12.5 : 13.5,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    borderBottom: 1,
    borderColor: "ev.border",
  });

  return (
    <Box sx={{ bgcolor: "ev.surface", border: 1, borderColor: "ev.border", borderRadius: "20px", overflow: "hidden" }}>
      {/* toolbar */}
      <Box sx={{ display: "flex", alignItems: { md: "flex-end" }, justifyContent: "space-between", gap: 2, p: 2.5, pb: 2,
        flexDirection: { xs: "column", md: "row" } }}>
        <Box sx={{ flexShrink: 0 }}>
          {eyebrow && <Typography variant="overline" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>{eyebrow}</Typography>}
          {title && <Typography variant="h2" component="h2" sx={{ color: "ev.ink", whiteSpace: "nowrap" }}>{title}</Typography>}
        </Box>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
          {toolbarExtra}
          <Button variant="outlined" startIcon={<ViewColumnOutlined />} endIcon={<KeyboardArrowDown />}
            onClick={(e) => setMenuAnchor(e.currentTarget)} aria-haspopup="true">
            Columns
            <Box component="span" sx={{ ml: 1, px: 0.75, borderRadius: 1, bgcolor: "ev.sunken", fontFamily: mono, fontSize: 11 }}>
              {visibleCount}/{allLeaf.length}
            </Box>
          </Button>
          <ToggleButtonGroup exclusive size="small" value={prefs.density} aria-label="Row density"
            onChange={(_e, v) => v && setPrefs((p) => ({ ...p, density: v }))}>
            {Object.keys(DENSITY).map((k) => <ToggleButton key={k} value={k}>{DENSITY_LABEL[k]}</ToggleButton>)}
          </ToggleButtonGroup>
          <Button
            variant={justReset ? "contained" : "outlined"}
            color={justReset ? "info" : "inherit"}
            startIcon={justReset ? <Check /> : <Replay />}
            onClick={reset}
            sx={justReset ? { bgcolor: brand.blue600, color: "#fff" } : undefined}
          >
            {justReset ? "Reset done" : "Reset"}
          </Button>
        </Box>
      </Box>

      {/* column picker */}
      <Menu anchorEl={menuAnchor} open={!!menuAnchor} onClose={() => setMenuAnchor(null)}
        slotProps={{ paper: { sx: { minWidth: 260, py: 0.5 } } }}>
        <Typography variant="caption" color="text.secondary" sx={{ px: 2, py: 0.75, display: "block" }}>
          Show, pin and drag to reorder
        </Typography>
        {table.getState().columnOrder.map((id) => {
          const col = table.getColumn(id);
          if (!col) return null;
          const label = col.columnDef.meta?.label ?? id;
          const hideable = col.columnDef.meta?.hideable !== false;
          return (
            <MenuItem
              key={id}
              draggable
              onDragStart={() => setDragId(id)}
              onDragOver={(e) => { e.preventDefault(); setDropId(id); }}
              onDrop={() => { moveColumn(dragId, id); setDragId(null); setDropId(null); }}
              onClick={() => hideable && col.toggleVisibility()}
              sx={{ gap: 1, py: 0.5, borderTop: 2, borderColor: dropId === id && dragId !== id ? brand.blue600 : "transparent" }}
            >
              <DragIndicator fontSize="small" sx={{ color: "text.disabled", cursor: "grab" }} />
              <Checkbox size="small" checked={col.getIsVisible()} disabled={!hideable} sx={{ p: 0.5 }}
                slotProps={{ input: { "aria-label": `Show ${label}` } }} />
              <Box sx={{ flex: 1 }}>{label}</Box>
              <Tooltip title={col.getIsPinned() ? "Unpin" : "Pin to the left"}>
                <IconButton size="small" aria-label={col.getIsPinned() ? `Unpin ${label}` : `Pin ${label}`}
                  onClick={(e) => { e.stopPropagation(); col.pin(col.getIsPinned() ? false : "left"); }}>
                  {col.getIsPinned() ? <PushPin sx={{ fontSize: 16, color: brand.blue600 }} /> : <PushPinOutlined sx={{ fontSize: 16 }} />}
                </IconButton>
              </Tooltip>
            </MenuItem>
          );
        })}
        <Box sx={{ px: 1, pt: 0.5 }}>
          <Button size="small" fullWidth onClick={() => table.toggleAllColumnsVisible(true)}>Show all</Button>
        </Box>
      </Menu>

      {/* table */}
      <Box ref={scrollRef} sx={{ overflowX: "auto" }} onScroll={(e) => setScrolled(e.currentTarget.scrollLeft > 0)}>
        <Box component="table" sx={{ borderCollapse: "separate", borderSpacing: 0, tableLayout: "fixed",
          width: Math.max(table.getTotalSize(), 0), minWidth: "100%" }}>
          <Box component="thead">
            {table.getHeaderGroups().map((hg) => (
              <Box component="tr" key={hg.id}>
                {hg.headers.map((header) => {
                  const col = header.column;
                  const sorted = col.getIsSorted();
                  return (
                    <Box
                      component="th"
                      key={header.id}
                      scope="col"
                      draggable
                      onDragStart={() => setDragId(col.id)}
                      onDragOver={(e) => { e.preventDefault(); setDropId(col.id); }}
                      onDragLeave={() => setDropId(null)}
                      onDrop={() => { moveColumn(dragId, col.id); setDragId(null); setDropId(null); }}
                      aria-sort={sorted ? (sorted === "asc" ? "ascending" : "descending") : undefined}
                      sx={{
                        ...cellBase(col),
                        fontFamily: undefined,
                        width: header.getSize(),
                        height: 40,
                        position: "relative",
                        bgcolor: "ev.sunken",
                        color: "text.secondary",
                        fontSize: 12,
                        fontWeight: 500,
                        userSelect: "none",
                        boxShadow: dropId === col.id && dragId !== col.id ? `inset 2px 0 0 ${brand.blue600}` : undefined,
                        ...pinStyle(col, true),
                        "&:hover .sort-icon": { opacity: 0.6 },
                      }}
                    >
                      <Box
                        component={col.getCanSort() ? "button" : "span"}
                        onClick={col.getCanSort() ? col.getToggleSortingHandler() : undefined}
                        sx={{ all: "unset", cursor: col.getCanSort() ? "pointer" : "grab", display: "inline-flex", alignItems: "center",
                          gap: 0.5, maxWidth: "100%", "&:focus-visible": { outline: `2px solid ${brand.blue600}`, borderRadius: 1 } }}
                      >
                        <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                          {flexRender(col.columnDef.header, header.getContext())}
                        </Box>
                        {col.getCanSort() && (
                          <Box component="span" className="sort-icon" sx={{ display: "inline-flex", opacity: sorted ? 1 : 0, "& svg": { fontSize: 14 } }}>
                            {sorted === "desc" ? <ArrowDownward /> : <ArrowUpward />}
                          </Box>
                        )}
                      </Box>
                      <Box
                        role="separator"
                        aria-label={`Resize ${col.columnDef.meta?.label ?? col.id}`}
                        tabIndex={0}
                        onMouseDown={header.getResizeHandler()}
                        onTouchStart={header.getResizeHandler()}
                        onKeyDown={(e) => {
                          if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                            e.preventDefault();
                            const delta = e.key === "ArrowRight" ? 16 : -16;
                            table.setColumnSizing((s) => ({ ...s, [col.id]: Math.max(72, header.getSize() + delta) }));
                          }
                        }}
                        onClick={(e) => e.stopPropagation()}
                        draggable={false}
                        sx={{ position: "absolute", right: 0, top: 8, bottom: 8, width: 4, cursor: "col-resize", borderRadius: 2,
                          bgcolor: col.getIsResizing() ? brand.blue600 : "ev.border", "&:hover, &:focus-visible": { bgcolor: brand.blue600 } }}
                      />
                    </Box>
                  );
                })}
              </Box>
            ))}
          </Box>
          <Box component="tbody">
            {loading && Array.from({ length: 6 }).map((_, i) => (
              <Box component="tr" key={`s${i}`}>
                {table.getVisibleLeafColumns().map((col) => (
                  <Box component="td" key={col.id} sx={{ ...cellBase(col), height: d.row }}><Skeleton /></Box>
                ))}
              </Box>
            ))}
            {!loading && table.getRowModel().rows.map((row) => (
              <Box
                component="tr"
                key={row.id}
                onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                sx={{ cursor: onRowClick ? "pointer" : "default", "&:hover td": { bgcolor: "ev.sunken" } }}
              >
                {row.getVisibleCells().map((cell) => (
                  <Box component="td" key={cell.id} sx={{ ...cellBase(cell.column), height: d.row, color: "ev.text",
                    width: cell.column.getSize(), ...pinStyle(cell.column, false) }}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </Box>
                ))}
              </Box>
            ))}
            {!loading && data.length === 0 && (
              <Box component="tr">
                <Box component="td" colSpan={table.getVisibleLeafColumns().length} sx={{ borderBottom: 0 }}>
                  {empty}
                </Box>
              </Box>
            )}
          </Box>
        </Box>
      </Box>

      {/* footer */}
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, px: 2.5, flexWrap: "wrap" }}>
        <Typography variant="caption" color="text.secondary" sx={{ py: 1.5 }}>
          {visibleCount} of {allLeaf.length} columns · {DENSITY_LABEL[prefs.density]} · drag headers to reorder
        </Typography>
        {pagination && (
          <TablePagination
            component="div"
            count={pagination.total}
            page={pagination.page}
            rowsPerPage={pagination.perPage}
            rowsPerPageOptions={[10, 20, 50]}
            onPageChange={(_e, p) => pagination.onPageChange(p)}
            onRowsPerPageChange={(e) => pagination.onPerPageChange(Number(e.target.value))}
            labelRowsPerPage="Rows"
          />
        )}
      </Box>
    </Box>
  );
}
