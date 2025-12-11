
import { useState } from "react";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Upload, 
  FileSpreadsheet, 
  Bot, 
  Sparkles, 
  Check, 
  X,
  Loader2,
  Database
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence } from "framer-motion";

export default function Admin() {
  const [isScanning, setIsScanning] = useState(false);
  const [foundLeads, setFoundLeads] = useState<any[]>([]);

  const startScan = () => {
    setIsScanning(true);
    // Simulate AI Scan
    setTimeout(() => {
      setFoundLeads([
        { name: "Lincoln Riley", school: "USC", email: "lriley@usc.edu", confidence: "High" },
        { name: "Brian Kelly", school: "LSU", email: "bkelly@lsu.edu", confidence: "Medium" },
        { name: "Kirby Smart", school: "Georgia", email: "ksmart@uga.edu", confidence: "High" },
      ]);
      setIsScanning(false);
    }, 2500);
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <h1 className="text-4xl font-heading font-bold">Admin Workstation</h1>
          <p className="text-muted-foreground">Manage data integrity and run AI automation agents.</p>
        </div>

        <Tabs defaultValue="upload" className="w-full">
          <TabsList className="grid w-full grid-cols-2 h-12 bg-secondary/30 p-1">
            <TabsTrigger value="upload" className="data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm">
              <Database className="mr-2 h-4 w-4" /> Data Management
            </TabsTrigger>
            <TabsTrigger value="ai" className="data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm">
              <Bot className="mr-2 h-4 w-4" /> AI Research Agent
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upload" className="mt-6">
            <Card className="border-dashed border-2 border-border shadow-none bg-secondary/5">
              <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                <div className="h-20 w-20 bg-background rounded-full flex items-center justify-center shadow-sm mb-6">
                  <Upload className="h-10 w-10 text-muted-foreground" />
                </div>
                <h3 className="text-xl font-bold">Smart Bulk Upload</h3>
                <p className="text-muted-foreground max-w-sm mt-2 mb-8">
                  Drag and drop Excel, CSV, or PDF files here. The system will automatically parse and deduplicate coaches based on name and school.
                </p>
                <Button className="bg-primary text-primary-foreground hover:bg-primary/90">
                  <FileSpreadsheet className="mr-2 h-4 w-4" /> Select Files
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="ai" className="mt-6 space-y-6">
            <div className="flex items-center justify-between bg-card p-6 rounded-xl border border-border shadow-luxury">
              <div>
                <h3 className="text-lg font-bold flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-primary" /> 
                  Automated Contact Discovery
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Agent scans missing fields and queries university directories.
                </p>
              </div>
              <Button 
                onClick={startScan} 
                disabled={isScanning || foundLeads.length > 0}
                className="bg-primary text-primary-foreground"
              >
                {isScanning ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Scanning...
                  </>
                ) : (
                  "Run Research Agent"
                )}
              </Button>
            </div>

            <AnimatePresence>
              {foundLeads.length > 0 && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  className="space-y-4"
                >
                  <div className="flex items-center justify-between px-2">
                    <h4 className="font-bold text-muted-foreground uppercase text-xs tracking-wider">Suggested Updates ({foundLeads.length})</h4>
                    <Button variant="ghost" size="sm" onClick={() => setFoundLeads([])} className="text-xs">Clear All</Button>
                  </div>
                  
                  {foundLeads.map((lead, i) => (
                    <motion.div 
                      key={i}
                      initial={{ x: -20, opacity: 0 }}
                      animate={{ x: 0, opacity: 1 }}
                      transition={{ delay: i * 0.1 }}
                    >
                      <Card className="overflow-hidden border-border">
                        <div className="flex items-center p-4 gap-4">
                          <div className="h-10 w-10 rounded-full bg-secondary flex items-center justify-center font-bold text-muted-foreground">
                            {lead.name.charAt(0)}
                          </div>
                          <div className="flex-1">
                            <h4 className="font-bold">{lead.name}</h4>
                            <p className="text-xs text-muted-foreground">{lead.school}</p>
                          </div>
                          
                          <div className="flex items-center gap-4 bg-secondary/30 px-4 py-2 rounded-md">
                            <span className="text-sm font-mono text-foreground">{lead.email}</span>
                            <Badge variant="outline" className="text-xs bg-background">
                              {lead.confidence} Confidence
                            </Badge>
                          </div>

                          <div className="flex items-center gap-2 ml-4">
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700">
                              <Check className="h-4 w-4" />
                            </Button>
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:bg-destructive/10">
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </Card>
                    </motion.div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}
