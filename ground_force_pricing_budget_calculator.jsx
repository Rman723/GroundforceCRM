import React, { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Plus, Trash2 } from "lucide-react";
import { motion } from "framer-motion";

// ----- Helper formatting -----
const fmt = (n) => {
  if (Number.isNaN(n) || !isFinite(n)) return "-";
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const toNumber = (v, def = 0) => {
  const n = parseFloat(String(v).replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? n : def;
};

export default function PricingCalculator() {
  // ---- Employees ----
  const [employees, setEmployees] = useState([
    { id: 1, name: "Crew Lead", wage: 25 },
    { id: 2, name: "Crew Member", wage: 21 },
  ]);

  // Payroll burden (employer) — defaults from our chat
  const [cppRate, setCppRate] = useState(5.95); // % of wage until cap
  const [eiEmployerRate, setEiEmployerRate] = useState(2.296); // % of wage until cap
  const [wcbRate, setWcbRate] = useState(1.85); // % of wage (set class)
  const [useLandscapingWcb, setUseLandscapingWcb] = useState(false);

  // ---- Operating expenses (monthly) ----
  const [expenses, setExpenses] = useState([
    { id: 1, label: "Truck Payment", amount: 600 },
    { id: 2, label: "Truck + Trailer Insurance", amount: 477.75 },
    { id: 3, label: "Fuel", amount: 210 },
    { id: 4, label: "Registration", amount: 8.33 },
    { id: 5, label: "Repair & Maintenance", amount: 190 },
    { id: 6, label: "Misc Ops", amount: 285.5 }, // fills to your earlier $1,871.58 example
  ]);

  const [schedule, setSchedule] = useState({
    pattern: "4x10", // or 5x8 or custom
    hoursPerWeek: 40,
    workDaysPerWeek: 4,
    hoursPerDay: 10,
  });

  const [profitMode, setProfitMode] = useState("margin"); // margin vs markup
  const [profitPct, setProfitPct] = useState(30); // 30% target

  // Mowing/production knobs
  const [minsWorkPerLawn, setMinsWorkPerLawn] = useState(15);
  const [minsDrivePerLawn, setMinsDrivePerLawn] = useState(4);
  const [pricePerCut, setPricePerCut] = useState(43.25);

  // Day targets
  const [dayLength, setDayLength] = useState(10); // show both 8 and 10 later

  // Derived: WCB toggle convenience
  const effectiveWcb = useLandscapingWcb ? 1.92 : wcbRate;

  // ----- Calculations -----
  const totals = useMemo(() => {
    const monthlyWeeks = 4.33; // average month
    const hoursPerWeek = toNumber(schedule.hoursPerWeek, 40);
    const monthlyHours = hoursPerWeek * monthlyWeeks;

    // Employee loaded wages
    const payrollPct = (toNumber(cppRate) + toNumber(eiEmployerRate) + toNumber(effectiveWcb)) / 100.0; // decimal
    const loadedEmployees = employees.map((e) => ({
      ...e,
      loaded: toNumber(e.wage) * (1 + payrollPct),
    }));

    const laborPerHour = loadedEmployees.reduce((s, e) => s + toNumber(e.loaded), 0); // $/crew-hr

    const monthlyOverhead = expenses.reduce((s, x) => s + toNumber(x.amount), 0);
    const overheadPerHour = monthlyHours > 0 ? monthlyOverhead / monthlyHours : 0;

    const costPerHour = laborPerHour + overheadPerHour; // $/crew-hr

    const margin = toNumber(profitPct) / 100.0;
    const requiredRatePerHour = profitMode === "margin"
      ? (costPerHour / (1 - margin))
      : (costPerHour * (1 + margin));

    const dayHrs = toNumber(dayLength, 10);
    const requiredPerDay = requiredRatePerHour * dayHrs;

    // Production: mowing
    const minsPerLawn = toNumber(minsWorkPerLawn) + toNumber(minsDrivePerLawn);
    const lawnsPerHour = minsPerLawn > 0 ? 60 / minsPerLawn : 0;
    const lawnsPer8 = lawnsPerHour * 8;
    const lawnsPer10 = lawnsPerHour * 10;

    // Revenue checks at given price
    const revPerHourAtPrice = toNumber(pricePerCut) * lawnsPerHour; // $/crew-hr at this price

    // What price per cut is needed to hit requiredRatePerHour given lawnsPerHour?
    const neededPricePerCut = lawnsPerHour > 0 ? requiredRatePerHour / lawnsPerHour : 0;

    return {
      monthlyWeeks,
      monthlyHours,
      laborPerHour,
      overheadPerHour,
      costPerHour,
      requiredRatePerHour,
      requiredPerDay,
      lawnsPerHour,
      lawnsPer8,
      lawnsPer10,
      revPerHourAtPrice,
      neededPricePerCut,
      monthlyOverhead,
      payrollPct,
      loadedEmployees,
    };
  }, [employees, cppRate, eiEmployerRate, effectiveWcb, expenses, schedule, profitMode, profitPct, minsWorkPerLawn, minsDrivePerLawn, dayLength, pricePerCut]);

  // ----- UI helpers -----
  const addEmployee = () => {
    const id = Math.max(0, ...employees.map(e => e.id)) + 1;
    setEmployees([...employees, { id, name: `Employee ${id}`, wage: 20 }]);
  };
  const removeEmployee = (id) => setEmployees(employees.filter(e => e.id !== id));

  const addExpense = () => {
    const id = Math.max(0, ...expenses.map(e => e.id)) + 1;
    setExpenses([...expenses, { id, label: "New Expense", amount: 0 }]);
  };
  const removeExpense = (id) => setExpenses(expenses.filter(e => e.id !== id));

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <motion.h1 initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="text-3xl font-semibold">
        GroundForce Pricing & Budget Calculator
      </motion.h1>

      <Tabs defaultValue="inputs" className="w-full">
        <TabsList>
          <TabsTrigger value="inputs">Inputs</TabsTrigger>
          <TabsTrigger value="results">Results</TabsTrigger>
        </TabsList>

        <TabsContent value="inputs" className="space-y-6">
          {/* Employees */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Crew & Payroll Burden</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>CPP % (employer)</Label>
                  <Input type="number" step="0.01" value={cppRate} onChange={(e) => setCppRate(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>EI % (employer total)</Label>
                  <Input type="number" step="0.001" value={eiEmployerRate} onChange={(e) => setEiEmployerRate(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>WCB %</Label>
                  <div className="flex items-center gap-3">
                    <Input type="number" step="0.01" value={wcbRate} onChange={(e) => setWcbRate(e.target.value)} className="max-w-[160px]" />
                    <div className="flex items-center gap-2">
                      <Switch checked={useLandscapingWcb} onCheckedChange={setUseLandscapingWcb} />
                      <span className="text-sm text-muted-foreground">Use Landscaping Class (1.92%)</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-medium">Employees</h3>
                  <Button size="sm" variant="secondary" onClick={addEmployee}><Plus className="h-4 w-4 mr-1"/>Add</Button>
                </div>
                <div className="grid grid-cols-12 gap-2 text-sm font-medium text-muted-foreground mb-1">
                  <div className="col-span-5">Name</div>
                  <div className="col-span-3">Wage $/hr</div>
                  <div className="col-span-3">Loaded $/hr</div>
                  <div className="col-span-1"></div>
                </div>
                {employees.map((e) => (
                  <div key={e.id} className="grid grid-cols-12 gap-2 items-center py-1">
                    <Input className="col-span-5" value={e.name} onChange={(ev) => setEmployees(employees.map(x => x.id===e.id? { ...x, name: ev.target.value }: x))} />
                    <Input className="col-span-3" type="number" step="0.01" value={e.wage} onChange={(ev) => setEmployees(employees.map(x => x.id===e.id? { ...x, wage: ev.target.value }: x))} />
                    <div className="col-span-3 text-right tabular-nums">${fmt(toNumber(e.wage) * (1 + totals.payrollPct))}</div>
                    <div className="col-span-1 flex justify-end">
                      <Button size="icon" variant="ghost" onClick={() => removeEmployee(e.id)}><Trash2 className="h-4 w-4"/></Button>
                    </div>
                  </div>
                ))}
                <div className="text-right text-sm text-muted-foreground mt-2">Total labor (loaded) per crew-hour: <span className="font-semibold">${fmt(totals.laborPerHour)}</span></div>
              </div>
            </CardContent>
          </Card>

          {/* Expenses */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Operating Expenses (Monthly)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between mb-2">
                <div className="text-sm text-muted-foreground">Convert to per-hour using hours/month from your schedule.</div>
                <Button size="sm" variant="secondary" onClick={addExpense}><Plus className="h-4 w-4 mr-1"/>Add</Button>
              </div>
              <div className="grid grid-cols-12 gap-2 text-sm font-medium text-muted-foreground mb-1">
                <div className="col-span-7">Label</div>
                <div className="col-span-4">Amount $/month</div>
                <div className="col-span-1"></div>
              </div>
              {expenses.map((x) => (
                <div key={x.id} className="grid grid-cols-12 gap-2 items-center py-1">
                  <Input className="col-span-7" value={x.label} onChange={(e)=>setExpenses(expenses.map(z=>z.id===x.id?{...z,label:e.target.value}:z))} />
                  <Input className="col-span-4" type="number" step="0.01" value={x.amount} onChange={(e)=>setExpenses(expenses.map(z=>z.id===x.id?{...z,amount:e.target.value}:z))} />
                  <div className="col-span-1 flex justify-end"><Button size="icon" variant="ghost" onClick={()=>removeExpense(x.id)}><Trash2 className="h-4 w-4"/></Button></div>
                </div>
              ))}
              <div className="mt-2 text-right text-sm text-muted-foreground">Monthly overhead total: <span className="font-semibold">${fmt(totals.monthlyOverhead)}</span> → Per-hour: <span className="font-semibold">${fmt(totals.overheadPerHour)}</span></div>
            </CardContent>
          </Card>

          {/* Schedule & Profit */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Schedule & Profit Target</CardTitle>
            </CardHeader>
            <CardContent className="grid md:grid-cols-3 gap-4">
              <div>
                <Label>Pattern</Label>
                <Select value={schedule.pattern} onValueChange={(v)=>{
                  if (v === "4x10") setSchedule({ pattern: v, hoursPerWeek: 40, workDaysPerWeek: 4, hoursPerDay: 10 });
                  else if (v === "5x8") setSchedule({ pattern: v, hoursPerWeek: 40, workDaysPerWeek: 5, hoursPerDay: 8 });
                  else setSchedule({ ...schedule, pattern: v });
                }}>
                  <SelectTrigger><SelectValue/></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="4x10">4 × 10s (40 hrs)</SelectItem>
                    <SelectItem value="5x8">5 × 8s (40 hrs)</SelectItem>
                    <SelectItem value="custom">Custom</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Hours / Week</Label>
                <Input type="number" step="1" value={schedule.hoursPerWeek} onChange={(e)=>setSchedule({ ...schedule, hoursPerWeek: toNumber(e.target.value, 40) })} />
                <p className="text-xs text-muted-foreground mt-1">Monthly hours ≈ {fmt(schedule.hoursPerWeek * 4.33)}</p>
              </div>
              <div>
                <Label>Profit Target</Label>
                <div className="flex items-center gap-2 mt-1">
                  <Select value={profitMode} onValueChange={setProfitMode}>
                    <SelectTrigger className="w-32"><SelectValue/></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="margin">Margin</SelectItem>
                      <SelectItem value="markup">Markup</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input className="w-24" type="number" step="0.1" value={profitPct} onChange={(e)=>setProfitPct(e.target.value)} />
                  <span className="text-sm text-muted-foreground">%</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Production knobs */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Mowing Throughput (optional)</CardTitle>
            </CardHeader>
            <CardContent className="grid md:grid-cols-4 gap-4">
              <div>
                <Label>Work mins / lawn</Label>
                <Input type="number" step="0.5" value={minsWorkPerLawn} onChange={(e)=>setMinsWorkPerLawn(e.target.value)} />
              </div>
              <div>
                <Label>Drive mins / lawn</Label>
                <Input type="number" step="0.5" value={minsDrivePerLawn} onChange={(e)=>setMinsDrivePerLawn(e.target.value)} />
              </div>
              <div>
                <Label>Current price / cut</Label>
                <Input type="number" step="0.01" value={pricePerCut} onChange={(e)=>setPricePerCut(e.target.value)} />
              </div>
              <div>
                <Label>Day length (hrs)</Label>
                <Select value={String(dayLength)} onValueChange={(v)=>setDayLength(parseFloat(v))}>
                  <SelectTrigger><SelectValue/></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="8">8</SelectItem>
                    <SelectItem value="10">10</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="results" className="space-y-6">
          {/* Summary cards */}
          <div className="grid lg:grid-cols-4 md:grid-cols-2 gap-4">
            <Card><CardHeader><CardTitle>Labor (loaded) $/hr</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">${fmt(totals.laborPerHour)}</CardContent></Card>
            <Card><CardHeader><CardTitle>Overhead $/hr</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">${fmt(totals.overheadPerHour)}</CardContent></Card>
            <Card><CardHeader><CardTitle>Cost $/hr</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">${fmt(totals.costPerHour)}</CardContent></Card>
            <Card><CardHeader><CardTitle>Required $/hr ({profitMode} {profitPct}%)</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">${fmt(totals.requiredRatePerHour)}</CardContent></Card>
          </div>

          <div className="grid lg:grid-cols-3 gap-4">
            <Card>
              <CardHeader><CardTitle>Daily Targets</CardTitle></CardHeader>
              <CardContent className="space-y-1">
                <div className="flex justify-between text-sm"><span>Day length (hrs)</span><span className="font-medium">{dayLength}</span></div>
                <div className="flex justify-between text-sm"><span>Revenue / day (target)</span><span className="font-semibold">${fmt(totals.requiredPerDay)}</span></div>
                <div className="flex justify-between text-sm"><span>Monthly hours (≈)</span><span className="font-medium">{fmt(schedule.hoursPerWeek * 4.33)}</span></div>
                <div className="flex justify-between text-sm"><span>Monthly overhead</span><span className="font-medium">${fmt(totals.monthlyOverhead)}</span></div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Mowing Capacity</CardTitle></CardHeader>
              <CardContent className="space-y-1">
                <div className="flex justify-between text-sm"><span>Lawns / hour</span><span className="font-semibold">{fmt(totals.lawnsPerHour)}</span></div>
                <div className="flex justify-between text-sm"><span>Lawns / 8-hr day</span><span className="font-medium">{fmt(totals.lawnsPer8)}</span></div>
                <div className="flex justify-between text-sm"><span>Lawns / 10-hr day</span><span className="font-medium">{fmt(totals.lawnsPer10)}</span></div>
                <div className="flex justify-between text-sm"><span>Rev $/hr at ${fmt(pricePerCut)}/cut</span><span className="font-medium">${fmt(totals.revPerHourAtPrice)}</span></div>
                <div className="flex justify-between text-sm"><span>Needed price / cut</span><span className="font-semibold">${fmt(totals.neededPricePerCut)}</span></div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
              <CardContent className="text-sm text-muted-foreground space-y-2">
                <p>Payroll burden applies to current wages until annual caps; adjust CPP/EI % here as a simple per-hour approximation.</p>
                <p>Switch WCB to Landscaping class if needed.</p>
                <p>Use <strong>Margin</strong> mode for true profit margin targets; <strong>Markup</strong> is simpler but yields a smaller margin.</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
