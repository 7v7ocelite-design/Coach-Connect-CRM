import { useState } from "react";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { 
  Calculator, 
  AlertTriangle, 
  CheckCircle, 
  Clock, 
  GraduationCap,
  Info
} from "lucide-react";

interface EligibilityResult {
  yearsRemaining: string;
  immediateEligibility: boolean;
  eligibilityNote: string;
  warnings: string[];
  academicStatus: string;
}

function calculateEligibility(
  gpa: number,
  credits: number,
  yearsPlayed: number,
  hasRedshirt: boolean,
  transferCount: number
): EligibilityResult {
  const warnings: string[] = [];
  
  const totalYearsUsed = yearsPlayed;
  const maxYears = hasRedshirt ? 5 : 4;
  const yearsRemaining = Math.max(0, maxYears - totalYearsUsed);
  
  let yearsRemainingText = `${yearsRemaining} year${yearsRemaining !== 1 ? 's' : ''} remaining`;
  if (hasRedshirt && yearsRemaining > 0) {
    yearsRemainingText = `${yearsRemaining} year${yearsRemaining !== 1 ? 's' : ''} remaining (includes redshirt)`;
  }
  
  let immediateEligibility = true;
  let eligibilityNote = "";
  
  if (transferCount === 0) {
    immediateEligibility = true;
    eligibilityNote = "First-time transfer or incoming freshman - immediate eligibility";
  } else if (transferCount === 1) {
    immediateEligibility = true;
    eligibilityNote = "One-time transfer exception applies - immediate eligibility";
  } else if (transferCount >= 2) {
    immediateEligibility = false;
    eligibilityNote = "Multiple transfers - may require NCAA waiver for immediate eligibility";
    warnings.push("NCAA waiver likely required for immediate eligibility. Consult compliance office.");
  }
  
  let academicStatus = "Good Standing";
  if (gpa < 2.0) {
    academicStatus = "Academic Risk";
    warnings.push("GPA below 2.0 may affect eligibility. Work with academic advisor.");
  } else if (gpa < 2.3) {
    academicStatus = "Academic Warning";
    warnings.push("GPA is borderline. Some programs require 2.3+ for transfer admission.");
  }
  
  const expectedCreditsPerYear = 30;
  const expectedCredits = yearsPlayed * expectedCreditsPerYear;
  if (credits < expectedCredits * 0.8 && yearsPlayed > 0) {
    warnings.push("Credit hours appear below expected progress. Verify with registrar.");
  }
  
  if (yearsRemaining === 0) {
    warnings.push("No remaining eligibility based on years played.");
    immediateEligibility = false;
    eligibilityNote = "Eligibility exhausted - no remaining seasons";
  }
  
  return {
    yearsRemaining: yearsRemainingText,
    immediateEligibility,
    eligibilityNote,
    warnings,
    academicStatus,
  };
}

export default function EligibilityCalculator() {
  const [gpa, setGpa] = useState("");
  const [credits, setCredits] = useState("");
  const [yearsPlayed, setYearsPlayed] = useState("");
  const [hasRedshirt, setHasRedshirt] = useState(false);
  const [transferCount, setTransferCount] = useState("");
  const [result, setResult] = useState<EligibilityResult | null>(null);

  const handleCalculate = () => {
    const gpaNum = parseFloat(gpa) || 0;
    const creditsNum = parseInt(credits) || 0;
    const yearsNum = parseInt(yearsPlayed) || 0;
    const transfersNum = parseInt(transferCount) || 0;
    
    const eligibilityResult = calculateEligibility(
      gpaNum,
      creditsNum,
      yearsNum,
      hasRedshirt,
      transfersNum
    );
    
    setResult(eligibilityResult);
  };

  const handleReset = () => {
    setGpa("");
    setCredits("");
    setYearsPlayed("");
    setHasRedshirt(false);
    setTransferCount("");
    setResult(null);
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-4xl font-heading font-bold flex items-center gap-3" data-testid="text-calculator-title">
            <Calculator className="h-8 w-8 text-primary" />
            Eligibility Calculator
          </h1>
          <p className="text-muted-foreground mt-2">
            Estimate your NCAA eligibility status for the transfer portal
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <GraduationCap className="h-5 w-5" />
                Your Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="gpa">GPA</Label>
                <Input
                  id="gpa"
                  type="number"
                  step="0.01"
                  min="0"
                  max="4.0"
                  placeholder="e.g., 3.25"
                  value={gpa}
                  onChange={(e) => setGpa(e.target.value)}
                  data-testid="input-gpa"
                />
              </div>

              <div>
                <Label htmlFor="credits">Credits Completed</Label>
                <Input
                  id="credits"
                  type="number"
                  min="0"
                  max="200"
                  placeholder="e.g., 60"
                  value={credits}
                  onChange={(e) => setCredits(e.target.value)}
                  data-testid="input-credits"
                />
              </div>

              <div>
                <Label htmlFor="years">Years of Eligibility Used</Label>
                <Select value={yearsPlayed} onValueChange={setYearsPlayed}>
                  <SelectTrigger data-testid="select-years">
                    <SelectValue placeholder="Select years played" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">0 years (Freshman)</SelectItem>
                    <SelectItem value="1">1 year</SelectItem>
                    <SelectItem value="2">2 years</SelectItem>
                    <SelectItem value="3">3 years</SelectItem>
                    <SelectItem value="4">4 years</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="redshirt"
                  checked={hasRedshirt}
                  onCheckedChange={(checked) => setHasRedshirt(checked as boolean)}
                  data-testid="checkbox-redshirt"
                />
                <Label htmlFor="redshirt" className="cursor-pointer">
                  I have used a redshirt year
                </Label>
              </div>

              <div>
                <Label htmlFor="transfers">Previous Transfers</Label>
                <Select value={transferCount} onValueChange={setTransferCount}>
                  <SelectTrigger data-testid="select-transfers">
                    <SelectValue placeholder="Select transfer count" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">0 transfers (first time)</SelectItem>
                    <SelectItem value="1">1 previous transfer</SelectItem>
                    <SelectItem value="2">2 previous transfers</SelectItem>
                    <SelectItem value="3">3+ previous transfers</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex gap-3 pt-4">
                <Button 
                  onClick={handleCalculate} 
                  className="flex-1"
                  data-testid="button-calculate"
                >
                  <Calculator className="h-4 w-4 mr-2" />
                  Calculate
                </Button>
                <Button 
                  variant="outline" 
                  onClick={handleReset}
                  data-testid="button-reset"
                >
                  Reset
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Eligibility Results
              </CardTitle>
            </CardHeader>
            <CardContent>
              {result ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-lg bg-gray-50 border">
                    <p className="text-sm text-muted-foreground">Years Remaining</p>
                    <p className="text-2xl font-bold text-primary" data-testid="result-years">
                      {result.yearsRemaining}
                    </p>
                  </div>

                  <div className="p-4 rounded-lg border" style={{
                    backgroundColor: result.immediateEligibility ? '#DCFCE7' : '#FEF3C7'
                  }}>
                    <div className="flex items-center gap-2">
                      {result.immediateEligibility ? (
                        <CheckCircle className="h-5 w-5 text-green-600" />
                      ) : (
                        <AlertTriangle className="h-5 w-5 text-amber-600" />
                      )}
                      <p className="font-medium" data-testid="result-immediate">
                        Immediate Eligibility: {result.immediateEligibility ? 'Yes' : 'No / Uncertain'}
                      </p>
                    </div>
                    <p className="text-sm mt-1 text-gray-600">
                      {result.eligibilityNote}
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-gray-50 border">
                    <p className="text-sm text-muted-foreground">Academic Status</p>
                    <Badge variant={result.academicStatus === "Good Standing" ? "default" : "destructive"}>
                      {result.academicStatus}
                    </Badge>
                  </div>

                  {result.warnings.length > 0 && (
                    <div className="p-4 rounded-lg bg-amber-50 border border-amber-200">
                      <p className="font-medium text-amber-800 flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4" />
                        Warnings
                      </p>
                      <ul className="mt-2 space-y-1">
                        {result.warnings.map((warning, idx) => (
                          <li key={idx} className="text-sm text-amber-700" data-testid={`warning-${idx}`}>
                            • {warning}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Calculator className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Enter your information and click Calculate</p>
                  <p className="text-sm mt-1">to see your eligibility estimate</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="py-4">
            <div className="flex items-start gap-3">
              <Info className="h-5 w-5 text-amber-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium text-amber-800">Important Disclaimer</p>
                <p className="text-sm text-amber-700 mt-1">
                  This calculator provides <strong>estimates only</strong> and should not be considered official guidance. 
                  NCAA eligibility rules are complex and subject to change. Always consult with your school's 
                  compliance office or an NCAA eligibility specialist for official determinations.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
