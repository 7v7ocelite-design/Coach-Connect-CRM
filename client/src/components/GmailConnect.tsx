import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Mail, Check, ExternalLink, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function GmailConnect() {
  const queryClient = useQueryClient();

  const { data: status, isLoading } = useQuery({
    queryKey: ['gmail-status'],
    queryFn: async () => {
      const res = await fetch('/api/gmail/status', { credentials: 'include' });
      return res.json();
    },
  });

  const connectMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/gmail/auth-url', { credentials: 'include' });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      window.location.href = data.url;
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/gmail/disconnect', { 
        method: 'POST',
        credentials: 'include' 
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gmail-status'] });
    },
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-6">
          <div className="flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (status?.connected) {
    return (
      <Card className="border-green-200 bg-green-50">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-green-100 rounded-full">
              <Check className="h-4 w-4 text-green-600" />
            </div>
            <div>
              <CardTitle className="text-base">Gmail Connected</CardTitle>
              <CardDescription>You can send emails directly to coaches</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => disconnectMutation.mutate()}
            disabled={disconnectMutation.isPending}
            className="text-red-600 border-red-200 hover:bg-red-50"
            data-testid="button-disconnect-gmail"
          >
            {disconnectMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : null}
            Disconnect Gmail
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-gray-100 rounded-full">
            <Mail className="h-4 w-4 text-gray-600" />
          </div>
          <div>
            <CardTitle className="text-base">Connect Gmail</CardTitle>
            <CardDescription>Send emails to coaches directly from CFB Pipeline</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <Button
          onClick={() => connectMutation.mutate()}
          disabled={connectMutation.isPending}
          className="bg-[#D4A843] hover:bg-[#c49933] text-[#1a1a2e]"
          data-testid="button-connect-gmail"
        >
          {connectMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : (
            <ExternalLink className="h-4 w-4 mr-2" />
          )}
          Connect with Google
        </Button>
        <p className="text-xs text-gray-500 mt-2">
          We only request permission to send emails on your behalf.
        </p>
      </CardContent>
    </Card>
  );
}
