import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Upload, FileText, Database, Check, Loader2 } from 'lucide-react';

interface ParsedContact {
  name: string;
  title: string;
  email: string | null;
  phone: string | null;
  twitter: string | null;
  isNew: boolean;
  status: 'new' | 'update';
}

export default function CoachImporter() {
  const { toast } = useToast();
  const [schoolName, setSchoolName] = useState('');
  const [rawText, setRawText] = useState('');
  const [parsedContacts, setParsedContacts] = useState<ParsedContact[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [isStaged, setIsStaged] = useState(false);
  const [activeTab, setActiveTab] = useState<'paste' | 'csv'>('paste');
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncResults, setSyncResults] = useState<any>(null);

  const parseText = async () => {
    if (!schoolName.trim()) {
      toast({ title: 'Error', description: 'Please enter a school name first', variant: 'destructive' });
      return;
    }
    if (!rawText.trim()) {
      toast({ title: 'Error', description: 'Please paste some text to parse', variant: 'destructive' });
      return;
    }

    setIsParsing(true);
    try {
      const res = await fetch('/api/admin/parse-greenbook-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ text: rawText, schoolName }),
      });
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Failed to parse text');
      }
      
      setParsedContacts(data.contacts || []);
      setSelectedIds(new Set((data.contacts || []).map((_: any, i: number) => i)));
      setIsStaged(false);
      setSyncResults(null);
      
      toast({ 
        title: 'Parsed Successfully', 
        description: `Found ${data.contacts?.length || 0} contacts` 
      });
    } catch (error: any) {
      toast({ title: 'Parse Error', description: error.message, variant: 'destructive' });
    } finally {
      setIsParsing(false);
    }
  };

  const importToStaging = async () => {
    if (selectedIds.size === 0) {
      toast({ title: 'Error', description: 'Please select at least one contact', variant: 'destructive' });
      return;
    }

    setIsImporting(true);
    try {
      const selected = parsedContacts.filter((_, i) => selectedIds.has(i));
      const res = await fetch('/api/admin/commit-staff-contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ schoolName, contacts: selected, clearExisting: true }),
      });
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Failed to import');
      }
      
      setIsStaged(true);
      toast({ 
        title: 'Import Successful', 
        description: data.message || `${selected.length} contacts saved to staging` 
      });
    } catch (error: any) {
      toast({ title: 'Import Error', description: error.message, variant: 'destructive' });
    } finally {
      setIsImporting(false);
    }
  };

  const syncToCoaches = async () => {
    setIsSyncing(true);
    try {
      const res = await fetch('/api/admin/sync-staff-to-coaches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ schoolName }),
      });
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Failed to sync');
      }
      
      setSyncResults(data);
      toast({ 
        title: 'Sync Complete', 
        description: data.message || `Added: ${data.added}, Updated: ${data.updated}` 
      });
    } catch (error: any) {
      toast({ title: 'Sync Error', description: error.message, variant: 'destructive' });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (!schoolName.trim()) {
      toast({ title: 'Error', description: 'Please enter a school name first', variant: 'destructive' });
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    setIsParsing(true);
    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Upload failed');
      }
      
      toast({ 
        title: 'Upload Complete', 
        description: data.message || `${data.added} coaches added` 
      });
    } catch (error: any) {
      toast({ title: 'Upload Error', description: error.message, variant: 'destructive' });
    } finally {
      setIsParsing(false);
    }
  };

  const toggleSelectAll = (selectAll: boolean) => {
    if (selectAll) {
      setSelectedIds(new Set(parsedContacts.map((_, i) => i)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const toggleContact = (index: number) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(index)) {
      newSet.delete(index);
    } else {
      newSet.add(index);
    }
    setSelectedIds(newSet);
  };

  const newCount = parsedContacts.filter(c => c.isNew).length;
  const updateCount = parsedContacts.length - newCount;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5 text-[#D4A843]" />
            Import Coaches
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="school-name">School Name (required)</Label>
            <Input
              id="school-name"
              placeholder="e.g., Alabama Crimson Tide"
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              data-testid="input-school-name"
            />
          </div>

          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'paste' | 'csv')}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="paste" data-testid="tab-paste-text">
                <FileText className="h-4 w-4 mr-2" />
                Paste Text
              </TabsTrigger>
              <TabsTrigger value="csv" data-testid="tab-csv-upload">
                <Upload className="h-4 w-4 mr-2" />
                CSV Upload
              </TabsTrigger>
            </TabsList>

            <TabsContent value="paste" className="space-y-4">
              <div className="text-sm text-muted-foreground">
                Copy the entire staff contact table from Green Book and paste here
              </div>
              <Textarea
                placeholder="Paste staff list from Green Book here..."
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                className="min-h-[200px] font-mono text-sm"
                data-testid="textarea-greenbook-paste"
              />
              <Button 
                onClick={parseText}
                disabled={isParsing || !schoolName.trim() || !rawText.trim()}
                className="bg-[#D4A843] hover:bg-[#C49933]"
                data-testid="btn-parse-text"
              >
                {isParsing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Parsing...
                  </>
                ) : (
                  <>
                    <FileText className="mr-2 h-4 w-4" />
                    Parse Text
                  </>
                )}
              </Button>
            </TabsContent>

            <TabsContent value="csv" className="space-y-4">
              <div className="text-sm text-muted-foreground">
                Upload a CSV or Excel file with columns: Name, Position/Title, Email, Phone, Twitter
              </div>
              <div className="flex items-center gap-4">
                <Input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFileUpload}
                  disabled={isParsing || !schoolName.trim()}
                  data-testid="input-file-upload"
                />
              </div>
              {isParsing && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Uploading and processing...
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {parsedContacts.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">
                Preview ({parsedContacts.length} contacts)
              </CardTitle>
              <div className="flex items-center gap-2 text-sm">
                <Badge variant="default" className="bg-green-600">{newCount} new</Badge>
                <Badge variant="secondary" className="bg-yellow-500 text-white">{updateCount} updates</Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => toggleSelectAll(true)}
                data-testid="btn-select-all"
              >
                Select All
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => toggleSelectAll(false)}
                data-testid="btn-deselect-all"
              >
                Deselect All
              </Button>
              <span className="text-sm text-muted-foreground ml-2">
                {selectedIds.size} selected
              </span>
            </div>

            <div className="max-h-[400px] overflow-auto border rounded-lg">
              <table className="w-full text-sm">
                <thead className="bg-muted sticky top-0">
                  <tr>
                    <th className="p-2 text-left w-10"></th>
                    <th className="p-2 text-left">Name</th>
                    <th className="p-2 text-left">Title</th>
                    <th className="p-2 text-left">Email</th>
                    <th className="p-2 text-left">Phone</th>
                    <th className="p-2 text-left w-20">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {parsedContacts.map((contact, i) => (
                    <tr 
                      key={i} 
                      className={`border-t ${selectedIds.has(i) ? 'bg-[#D4A843]/5' : ''}`}
                      data-testid={`row-contact-${i}`}
                    >
                      <td className="p-2">
                        <Checkbox
                          checked={selectedIds.has(i)}
                          onCheckedChange={() => toggleContact(i)}
                          data-testid={`checkbox-contact-${i}`}
                        />
                      </td>
                      <td className="p-2 font-medium">{contact.name}</td>
                      <td className="p-2">{contact.title || '-'}</td>
                      <td className="p-2 text-xs">{contact.email || '-'}</td>
                      <td className="p-2 text-xs">{contact.phone || '-'}</td>
                      <td className="p-2">
                        <Badge 
                          variant={contact.isNew ? "default" : "secondary"}
                          className={contact.isNew ? "bg-green-600" : "bg-yellow-500 text-white"}
                        >
                          {contact.isNew ? 'New' : 'Update'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center gap-4 pt-4 border-t">
              <Button
                onClick={importToStaging}
                disabled={isImporting || selectedIds.size === 0}
                className="bg-[#D4A843] hover:bg-[#C49933]"
                data-testid="btn-import-staging"
              >
                {isImporting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Importing...
                  </>
                ) : (
                  <>
                    <Database className="mr-2 h-4 w-4" />
                    Import to Staging ({selectedIds.size})
                  </>
                )}
              </Button>

              <Button
                onClick={syncToCoaches}
                disabled={isSyncing || !isStaged}
                variant={isStaged ? "default" : "outline"}
                className={isStaged ? "bg-green-600 hover:bg-green-700" : ""}
                data-testid="btn-sync-coaches"
              >
                {isSyncing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Syncing...
                  </>
                ) : (
                  <>
                    <Check className="mr-2 h-4 w-4" />
                    Sync to Coaches Database
                  </>
                )}
              </Button>
            </div>

            {syncResults && (
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <div className="font-medium text-green-800">Sync Complete</div>
                <div className="text-sm text-green-700 mt-1">
                  Added: {syncResults.added} | Updated: {syncResults.updated} | Movements: {syncResults.movements || 0}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
