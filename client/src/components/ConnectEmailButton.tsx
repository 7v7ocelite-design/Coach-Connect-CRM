import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Mail, Check, X, Loader2 } from 'lucide-react';

interface ConnectEmailButtonProps {
  variant?: 'default' | 'compact';
  showDisconnect?: boolean;
}

export function ConnectEmailButton({ 
  variant = 'default',
  showDisconnect = true 
}: ConnectEmailButtonProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: userData } = useQuery({
    queryKey: ['/api/me'],
    queryFn: () => fetch('/api/me', { credentials: 'include' }).then(r => r.json())
  });

  const { data: gmailStatus, isLoading } = useQuery({
    queryKey: ['user-gmail-status'],
    queryFn: () => fetch('/api/user/gmail/status', { credentials: 'include' }).then(r => r.json())
  });

  const disconnectMutation = useMutation({
    mutationFn: () => fetch('/api/user/gmail/disconnect', { 
      method: 'POST', 
      credentials: 'include' 
    }).then(r => r.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-gmail-status'] });
      queryClient.invalidateQueries({ queryKey: ['/api/me'] });
      toast({ title: 'Gmail disconnected' });
    }
  });

  const handleConnect = () => {
    window.location.href = '/api/auth/gmail';
  };

  if (isLoading) {
    return (
      <Button variant="outline" disabled data-testid="button-gmail-loading">
        <Loader2 className="h-4 w-4 animate-spin mr-2" />
        Checking...
      </Button>
    );
  }

  // Only admins can connect Gmail (Google OAuth in Testing Mode)
  if (!userData?.user?.isAdmin) {
    return null;
  }

  if (gmailStatus?.connected) {
    if (variant === 'compact') {
      return (
        <div className="flex items-center gap-2">
          <span className="text-sm text-green-600 flex items-center gap-1">
            <Check className="h-4 w-4" />
            {gmailStatus.email}
          </span>
          {showDisconnect && (
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => disconnectMutation.mutate()}
              disabled={disconnectMutation.isPending}
              data-testid="button-gmail-disconnect-compact"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      );
    }

    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-green-600">
          <Check className="h-5 w-5" />
          <span>Connected: <strong>{gmailStatus.email}</strong></span>
        </div>
        {showDisconnect && (
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => disconnectMutation.mutate()}
            disabled={disconnectMutation.isPending}
            data-testid="button-gmail-disconnect"
          >
            {disconnectMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <X className="h-4 w-4 mr-2" />
            )}
            Disconnect Gmail
          </Button>
        )}
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <Button size="sm" onClick={handleConnect} data-testid="button-gmail-connect-compact">
        <Mail className="h-4 w-4 mr-2" />
        Connect Gmail
      </Button>
    );
  }

  return (
    <div className="space-y-2">
      <Button onClick={handleConnect} className="gap-2" data-testid="button-gmail-connect">
        <Mail className="h-4 w-4" />
        Connect Gmail Account
      </Button>
      <p className="text-xs text-gray-500">
        We only request permission to send emails. We cannot read your inbox.
      </p>
    </div>
  );
}
