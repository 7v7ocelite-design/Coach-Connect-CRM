import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Merge, Check, ArrowLeft } from 'lucide-react';
import { Link } from 'wouter';

interface DuplicateGroup {
  first_name: string;
  last_name: string;
  count: number;
  ids: string[];
  schools: string[];
}

export default function AdminDuplicates() {
  const queryClient = useQueryClient();
  
  const { data, isLoading } = useQuery({
    queryKey: ['/api/admin/duplicates'],
    queryFn: async () => {
      const res = await fetch('/api/admin/duplicates', { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch duplicates');
      return res.json();
    },
  });
  
  const mergeMutation = useMutation({
    mutationFn: async ({ keepId, archiveIds }: { keepId: string; archiveIds: string[] }) => {
      const res = await fetch('/api/admin/merge-coaches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keepId, archiveIds }),
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to merge coaches');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/duplicates'] });
      queryClient.invalidateQueries({ queryKey: ['/api/coaches'] });
      queryClient.invalidateQueries({ queryKey: ['/api/coaches/search'] });
    },
  });
  
  const handleMerge = (group: DuplicateGroup, keepIndex: number) => {
    const keepId = group.ids[keepIndex];
    const archiveIds = group.ids.filter((_, i) => i !== keepIndex);
    mergeMutation.mutate({ keepId, archiveIds });
  };
  
  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="mb-6">
          <Link href="/admin" className="inline-flex items-center gap-2 text-[#2D6A4F] hover:underline">
            <ArrowLeft className="w-4 h-4" />
            Back to Admin
          </Link>
        </div>
        
        <h1 className="text-3xl font-bold mb-2" data-testid="heading-duplicates">Duplicate Coaches</h1>
        <p className="text-gray-600 mb-6">
          Review and merge coaches who appear multiple times (likely moved schools).
        </p>
        
        {isLoading ? (
          <div className="text-center py-8" data-testid="loading-duplicates">Loading...</div>
        ) : data?.duplicates?.length === 0 ? (
          <div className="bg-green-50 border border-green-200 rounded-lg p-6 text-center" data-testid="no-duplicates">
            <Check className="w-12 h-12 text-green-500 mx-auto mb-2" />
            <p className="text-green-800">No duplicates found! Database is clean.</p>
          </div>
        ) : (
          <div className="space-y-4" data-testid="duplicates-list">
            {data?.duplicates?.map((group: DuplicateGroup, idx: number) => (
              <div key={idx} className="bg-white rounded-lg shadow border-t-3 border-[#2D6A4F] p-4" data-testid={`duplicate-group-${idx}`}>
                <div className="flex items-center gap-2 mb-3">
                  <AlertTriangle className="w-5 h-5 text-yellow-500" />
                  <span className="font-bold text-lg">
                    {group.first_name} {group.last_name}
                  </span>
                  <span className="text-sm text-gray-500">
                    ({group.count} records)
                  </span>
                </div>
                
                <div className="space-y-2">
                  {group.schools.map((school, i) => (
                    <div key={i} className="flex items-center justify-between bg-gray-50 p-3 rounded">
                      <span>{school || 'Unknown School'}</span>
                      <button
                        onClick={() => handleMerge(group, i)}
                        disabled={mergeMutation.isPending}
                        className="flex items-center gap-1 px-3 py-1 bg-[#2D6A4F] text-white rounded text-sm hover:bg-[#245A42] disabled:opacity-50"
                        data-testid={`button-keep-${idx}-${i}`}
                      >
                        <Merge className="w-4 h-4" />
                        Keep This One
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
