import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Globe, Facebook, Twitter, Instagram, MapPin, Building, Phone, Users, ExternalLink, Clock } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface SchoolProfileModalProps {
  schoolName: string;
  isOpen: boolean;
  onClose: () => void;
  onFilterBySchool?: (schoolName: string) => void;
}

export default function SchoolProfileModal({ 
  schoolName, 
  isOpen, 
  onClose, 
  onFilterBySchool 
}: SchoolProfileModalProps) {
  const { data, isLoading } = useQuery({
    queryKey: ['school', schoolName],
    queryFn: async () => {
      const res = await fetch(`/api/schools/by-name/${encodeURIComponent(schoolName)}`);
      if (!res.ok) throw new Error('School not found');
      return res.json();
    },
    enabled: isOpen && !!schoolName,
  });

  const school = data?.school;
  const coachCount = data?.coachCount || 0;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building className="h-5 w-5" />
            School Profile
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : school ? (
          <div className="space-y-6">
            {/* Header */}
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-2xl font-bold">{school.name}</h2>
                {school.nickname && (
                  <p className="text-lg text-muted-foreground">{school.nickname}</p>
                )}
                <div className="flex flex-wrap gap-2 mt-2">
                  {school.conference && (
                    <Badge variant="secondary">{school.conference}</Badge>
                  )}
                  {school.levelOfPlay && (
                    <Badge variant="outline">{school.levelOfPlay}</Badge>
                  )}
                  {school.division && (
                    <Badge variant="outline">{school.division}</Badge>
                  )}
                </div>
                {school.lastSyncedAt && (
                  <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Last updated: {formatDistanceToNow(new Date(school.lastSyncedAt), { addSuffix: true })}
                  </p>
                )}
              </div>
              {school.logoUrl && (
                <img src={school.logoUrl} alt={school.name} className="h-16 w-16 object-contain" />
              )}
            </div>

            {/* Colors */}
            {school.colors && (
              <div className="flex items-center gap-2 text-sm">
                <span className="font-medium">Colors:</span>
                <span>{school.colors}</span>
              </div>
            )}

            {/* Address */}
            {school.address && (
              <div className="flex items-start gap-2">
                <MapPin className="h-4 w-4 mt-1 text-muted-foreground" />
                <div className="text-sm whitespace-pre-line">{school.address}</div>
              </div>
            )}

            {/* Social Links */}
            <div className="flex flex-wrap gap-2">
              {school.website && (
                <Button variant="outline" size="sm" asChild>
                  <a href={school.website} target="_blank" rel="noopener noreferrer">
                    <Globe className="h-4 w-4 mr-1" />
                    Website
                    <ExternalLink className="h-3 w-3 ml-1" />
                  </a>
                </Button>
              )}
              {school.twitter && (
                <Button variant="outline" size="sm" asChild>
                  <a href={`https://twitter.com/${school.twitter}`} target="_blank" rel="noopener noreferrer">
                    <Twitter className="h-4 w-4 mr-1" />
                    @{school.twitter}
                  </a>
                </Button>
              )}
              {school.facebook && (
                <Button variant="outline" size="sm" asChild>
                  <a href={`https://facebook.com/${school.facebook}`} target="_blank" rel="noopener noreferrer">
                    <Facebook className="h-4 w-4 mr-1" />
                    Facebook
                  </a>
                </Button>
              )}
              {school.instagram && (
                <Button variant="outline" size="sm" asChild>
                  <a href={`https://instagram.com/${school.instagram}`} target="_blank" rel="noopener noreferrer">
                    <Instagram className="h-4 w-4 mr-1" />
                    @{school.instagram}
                  </a>
                </Button>
              )}
            </div>

            {/* Stadium Info */}
            {(school.stadiumName || school.fieldSurface || school.capacity) && (
              <div className="bg-muted/50 rounded-lg p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2">
                  <Building className="h-4 w-4" />
                  Stadium
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-sm">
                  {school.stadiumName && (
                    <div>
                      <span className="text-muted-foreground">Name:</span>{' '}
                      <span className="font-medium">{school.stadiumName}</span>
                    </div>
                  )}
                  {school.fieldSurface && (
                    <div>
                      <span className="text-muted-foreground">Surface:</span>{' '}
                      <span className="font-medium">{school.fieldSurface}</span>
                    </div>
                  )}
                  {school.capacity && (
                    <div>
                      <span className="text-muted-foreground">Capacity:</span>{' '}
                      <span className="font-medium">{school.capacity}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Phone Numbers */}
            {(school.gameDayPhone || school.officePhone) && (
              <div className="flex flex-wrap gap-4 text-sm">
                {school.officePhone && (
                  <div className="flex items-center gap-1">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Office:</span>
                    <a href={`tel:${school.officePhone}`} className="text-blue-600 hover:underline">
                      {school.officePhone}
                    </a>
                  </div>
                )}
                {school.gameDayPhone && (
                  <div className="flex items-center gap-1">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <span className="text-muted-foreground">Game Day:</span>
                    <a href={`tel:${school.gameDayPhone}`} className="text-blue-600 hover:underline">
                      {school.gameDayPhone}
                    </a>
                  </div>
                )}
              </div>
            )}

            {/* View Coaches Button */}
            <div className="pt-4 border-t">
              <Button 
                className="w-full"
                onClick={() => {
                  if (onFilterBySchool) {
                    onFilterBySchool(school.name);
                  }
                  onClose();
                }}
              >
                <Users className="h-4 w-4 mr-2" />
                View {coachCount} Coaches at {school.nickname || school.name}
              </Button>
            </div>
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <Building className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>School not found in database</p>
            <p className="text-sm">Import this school via Admin → Import to add it</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
