import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { RefreshCw, ArrowRight, TrendingUp, UserMinus, UserPlus } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface CoachMovement {
  id: string;
  coachId: string;
  coachName: string;
  fromSchool: string | null;
  toSchool: string | null;
  fromPosition: string | null;
  toPosition: string | null;
  movementType: string;
  movementDate: string;
  source: string | null;
  notes: string | null;
}

export function CoachingChangesWidget() {
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['coaching-movements'],
    queryFn: async () => {
      const res = await fetch('/api/coaching-movements?limit=8', { credentials: 'include' });
      return res.json();
    },
    refetchInterval: 60000,
  });

  const movements = data?.movements as CoachMovement[] || [];

  const getMovementDescription = (movement: CoachMovement) => {
    switch (movement.movementType) {
      case 'transfer':
        return (
          <span className="flex items-center gap-1">
            {movement.fromSchool || 'Unknown'} <ArrowRight className="w-3 h-3" /> {movement.toSchool || 'Unknown'}
          </span>
        );
      case 'promotion':
        return `Promoted to ${movement.toPosition || 'new role'} at ${movement.toSchool || movement.fromSchool || 'Unknown'}`;
      case 'departure':
        return `Left ${movement.fromSchool || 'their school'}`;
      case 'hire':
        return `Hired by ${movement.toSchool || 'Unknown'}`;
      default:
        return `${movement.fromSchool || ''} → ${movement.toSchool || ''}`;
    }
  };

  const getMovementIcon = (type: string) => {
    switch (type) {
      case 'transfer': return <ArrowRight className="w-3 h-3" />;
      case 'promotion': return <TrendingUp className="w-3 h-3" />;
      case 'departure': return <UserMinus className="w-3 h-3" />;
      case 'hire': return <UserPlus className="w-3 h-3" />;
      default: return <ArrowRight className="w-3 h-3" />;
    }
  };

  const getMovementColor = (type: string) => {
    switch (type) {
      case 'transfer': return 'bg-blue-500';
      case 'promotion': return 'bg-green-500';
      case 'departure': return 'bg-orange-500';
      case 'hire': return 'bg-purple-500';
      default: return 'bg-gray-500';
    }
  };

  const getDotColor = (type: string) => {
    switch (type) {
      case 'transfer': return 'bg-blue-400';
      case 'promotion': return 'bg-green-400';
      case 'departure': return 'bg-orange-400';
      case 'hire': return 'bg-purple-400';
      default: return 'bg-gray-400';
    }
  };

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-bold flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-[#D4A843]" />
            Coaching Carousel
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-8 w-8 p-0"
            data-testid="btn-refresh-movements"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="max-h-[350px] overflow-y-auto space-y-2 pr-1">
          {isLoading ? (
            [...Array(4)].map((_, i) => (
              <div key={i} className="flex items-start gap-3 p-2">
                <Skeleton className="w-2 h-2 rounded-full mt-2" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))
          ) : movements.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-gray-400">
              <RefreshCw className="w-8 h-8 mb-2 opacity-50" />
              <p className="text-sm">No recent coaching changes</p>
            </div>
          ) : (
            movements.map((movement) => (
              <div
                key={movement.id}
                className="flex items-start gap-3 p-2 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer group"
                data-testid={`movement-item-${movement.id}`}
              >
                <div className={`w-2 h-2 rounded-full mt-2 ${getDotColor(movement.movementType)}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-gray-900 truncate group-hover:text-[#D4A843] transition-colors">
                      {movement.coachName}
                    </span>
                    <Badge className={`${getMovementColor(movement.movementType)} text-[10px] px-1.5 py-0 h-4`}>
                      {getMovementIcon(movement.movementType)}
                    </Badge>
                  </div>
                  <div className="text-xs text-gray-600 truncate">
                    {getMovementDescription(movement)}
                  </div>
                  {movement.toPosition && movement.fromPosition !== movement.toPosition && (
                    <div className="text-[11px] text-gray-400 truncate">
                      → {movement.toPosition}
                    </div>
                  )}
                  <div className="text-[10px] text-gray-400 mt-0.5">
                    {formatDistanceToNow(new Date(movement.movementDate), { addSuffix: true })}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        
        {movements.length > 0 && (
          <div className="pt-3 mt-2 border-t border-gray-100">
            <Button variant="ghost" size="sm" className="w-full text-xs text-gray-500 hover:text-[#D4A843]">
              View All Changes
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default CoachingChangesWidget;
