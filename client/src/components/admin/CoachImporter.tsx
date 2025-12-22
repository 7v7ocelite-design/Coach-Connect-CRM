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
import { Upload, FileText, Database, Check, Loader2, Building } from 'lucide-react';

interface ParsedContact {
  name: string;
  title: string;
  assignments: string | null;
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
  const [teamInfo, setTeamInfo] = useState<any>(null);
  const [isSyncingSchool, setIsSyncingSchool] = useState(false);
  const [schoolSynced, setSchoolSynced] = useState(false);

  const resetForm = () => {
    setRawText('');
    setTeamInfo(null);
    setParsedContacts([]);
    setSelectedIds(new Set());
    setSchoolName('');
    setIsStaged(false);
    setSchoolSynced(false);
    setSyncResults(null);
  };

  // Helper to clean school names locally
  const cleanSchoolNameLocal = (name: string | null | undefined): string => {
    if (!name) return '';
    const stopWords = ['Nickname', 'Level Of Play', 'Conference', 'Colors', 'NCAA', 'NAIA', 'Address'];
    let cleaned = name;
    for (const word of stopWords) {
      const idx = cleaned.indexOf(word);
      if (idx > 0) {
        cleaned = cleaned.substring(0, idx).trim();
      }
    }
    return cleaned;
  };

  const syncSchool = async () => {
    if (!teamInfo?.name) {
      toast({ title: 'No school to sync', variant: 'destructive' });
      return;
    }
    
    setIsSyncingSchool(true);
    try {
      // Clean the name before sending
      const cleanName = cleanSchoolNameLocal(teamInfo.name);
      const schoolPayload = { ...teamInfo, name: cleanName };
      
      const res = await fetch('/api/admin/upsert-school', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(schoolPayload),
      });
      const data = await res.json();
      
      if (data.success) {
        // Update local state with clean name
        setTeamInfo({ ...teamInfo, name: cleanName });
        setSchoolName(cleanName);
        setSchoolSynced(true);
        toast({ 
          title: 'School Synced!', 
          description: `${cleanName} is now in the database. All users can see it.`
        });
      } else {
        toast({ title: 'Sync failed', description: data.error, variant: 'destructive' });
      }
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to sync school', variant: 'destructive' });
    }
    setIsSyncingSchool(false);
  };

  const parseText = async () => {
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
        body: JSON.stringify({ text: rawText }),
      });
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Failed to parse text');
      }
      
      setTeamInfo(data.teamInfo);
      setParsedContacts(data.contacts || []);
      setSelectedIds(new Set((data.contacts || []).map((_: any, i: number) => i)));
      setIsStaged(false);
      setSyncResults(null);
      setSchoolSynced(false);
      
      // Auto-fill school name from parsed data
      if (data.teamInfo?.name) {
        setSchoolName(data.teamInfo.name);
      }
      
      toast({ 
        title: 'Parsed Successfully', 
        description: `Found ${data.contacts?.length || 0} contacts for ${data.teamInfo?.name || 'Unknown School'}` 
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
      // First upsert the school if we have team info
      if (teamInfo?.name) {
        await fetch('/api/admin/upsert-school', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(teamInfo),
        });
      }
      
      // Then import selected contacts to staging
      const selected = parsedContacts.filter((_, i) => selectedIds.has(i));
      const res = await fetch('/api/admin/commit-staff-contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ 
          schoolName: teamInfo?.name || schoolName, 
          contacts: selected,
          clearExisting: true 
        }),
      });
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Failed to import');
      }
      
      setIsStaged(true);
      toast({ 
        title: 'Import Complete', 
        description: `School info saved. ${selected.length} contacts imported to staging.` 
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
        body: JSON.stringify({ schoolName: teamInfo?.name || schoolName }),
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

    const formData = new FormData();
    formData.append('file', file);

    setIsParsing(true);
    try {
      const res = await fetch('/api/admin/parse-greenbook-csv', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Upload failed');
      }
      
      // Set parsed data same as text parser
      setTeamInfo(data.teamInfo);
      setParsedContacts(data.contacts || []);
      setSelectedIds(new Set((data.contacts || []).map((_: any, i: number) => i)));
      setIsStaged(false);
      setSyncResults(null);
      setSchoolSynced(false);
      
      // Auto-fill school name from parsed data
      if (data.teamInfo?.name) {
        setSchoolName(data.teamInfo.name);
      }
      
      toast({ 
        title: 'CSV Parsed Successfully', 
        description: `Found ${data.contacts?.length || 0} contacts${data.teamInfo?.name ? ` for ${data.teamInfo.name}` : ''}` 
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
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Database className="h-5 w-5 text-[#D4A843]" />
              Import Coaches
            </div>
            {(parsedContacts.length > 0 || teamInfo) && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={resetForm}
                data-testid="btn-clear-form"
              >
                Clear / Start Over
              </Button>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="school-name">School Name (auto-extracted from paste)</Label>
            <Input
              id="school-name"
              placeholder="Will be auto-filled from Green Book data..."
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
                Copy the entire Green Book page (Team Info + Contacts) and paste here. School info will be auto-extracted.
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
                disabled={isParsing || !rawText.trim()}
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
                Upload a CSV or Excel file. Name the file like <code className="bg-gray-100 px-1 rounded">SchoolName_Import_Data.csv</code> to auto-extract school name.
              </div>
              <div className="flex items-center gap-4">
                <Input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFileUpload}
                  disabled={isParsing}
                  data-testid="input-file-upload"
                />
              </div>
              {isParsing && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Uploading and processing...
                </div>
              )}
              <div className="flex gap-4 text-sm">
                <a 
                  href="/api/admin/csv-template" 
                  className="text-blue-600 hover:underline"
                  download="coaches-template.csv"
                >
                  Download Coaches Template
                </a>
                <a 
                  href="/api/admin/csv-template-school" 
                  className="text-blue-600 hover:underline"
                  download="school-template.csv"
                >
                  Download School Template
                </a>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {teamInfo && (
        <Card className="border-blue-200 bg-blue-50/50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building className="h-5 w-5 text-blue-600" />
                <span>School Information</span>
              </div>
              <div className="flex items-center gap-2">
                {schoolSynced ? (
                  <Badge variant="secondary" className="bg-green-100 text-green-700 border-green-300">
                    <Check className="h-3 w-3 mr-1" /> School Saved
                  </Badge>
                ) : teamInfo.isNew ? (
                  <Badge variant="default" className="bg-blue-500">+ New School</Badge>
                ) : (
                  <Badge variant="secondary">↻ Update Existing</Badge>
                )}
                <Button 
                  size="sm" 
                  onClick={syncSchool}
                  disabled={isSyncingSchool || schoolSynced}
                  className={schoolSynced ? "bg-gray-400" : "bg-green-600 hover:bg-green-700"}
                  data-testid="btn-sync-school"
                >
                  {isSyncingSchool ? (
                    <><Loader2 className="h-4 w-4 animate-spin mr-1" /> Syncing...</>
                  ) : schoolSynced ? (
                    <><Check className="h-4 w-4 mr-1" /> Synced</>
                  ) : (
                    <><Database className="h-4 w-4 mr-1" /> Sync School</>
                  )}
                </Button>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
              {teamInfo.name && <div><span className="font-medium text-gray-500">Name:</span> {teamInfo.name}</div>}
              {teamInfo.nickname && <div><span className="font-medium text-gray-500">Nickname:</span> {teamInfo.nickname}</div>}
              {teamInfo.conference && <div><span className="font-medium text-gray-500">Conference:</span> {teamInfo.conference}</div>}
              {teamInfo.levelOfPlay && <div><span className="font-medium text-gray-500">Level:</span> {teamInfo.levelOfPlay}</div>}
              {teamInfo.colors && <div><span className="font-medium text-gray-500">Colors:</span> {teamInfo.colors}</div>}
              {teamInfo.stadiumName && <div><span className="font-medium text-gray-500">Stadium:</span> {teamInfo.stadiumName}</div>}
              {teamInfo.capacity && <div><span className="font-medium text-gray-500">Capacity:</span> {teamInfo.capacity}</div>}
              {teamInfo.website && <div><span className="font-medium text-gray-500">Website:</span> <a href={teamInfo.website} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">{teamInfo.website}</a></div>}
            </div>
            {teamInfo.address && (
              <div className="mt-2 text-sm">
                <span className="font-medium text-gray-500">Address:</span>
                <div className="whitespace-pre-line text-gray-700">{teamInfo.address}</div>
              </div>
            )}
            <div className="flex gap-4 mt-3 text-sm">
              {teamInfo.twitter && <span>𝕏 @{teamInfo.twitter}</span>}
              {teamInfo.instagram && <span>📷 @{teamInfo.instagram}</span>}
              {teamInfo.facebook && <span>📘 {teamInfo.facebook}</span>}
            </div>
          </CardContent>
        </Card>
      )}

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
                    <th className="p-2 text-left">Assign</th>
                    <th className="p-2 text-left">Email</th>
                    <th className="p-2 text-left">Phone</th>
                    <th className="p-2 text-left">Twitter</th>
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
                      <td className="p-2 text-xs text-gray-600">{contact.assignments || '-'}</td>
                      <td className="p-2 text-xs">{contact.email || '-'}</td>
                      <td className="p-2 text-xs">{contact.phone || '-'}</td>
                      <td className="p-2 text-xs">
                        {contact.twitter ? (
                          <span className="text-blue-600">@{contact.twitter}</span>
                        ) : '-'}
                      </td>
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
