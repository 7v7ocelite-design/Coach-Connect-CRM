import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { format, isPast, isToday, isTomorrow, differenceInDays } from "date-fns";
import {
  CheckCircle,
  Clock,
  AlertTriangle,
  Loader2,
  Calendar,
  User,
  Trash2,
  Bell,
  ListChecks,
} from "lucide-react";

interface CoachTask {
  id: string;
  coachId: string;
  userId: string;
  taskText: string;
  reminderDate: string;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
  coach: {
    id: string;
    firstName: string;
    lastName: string;
    schoolName: string | null;
  } | null;
  user: {
    id: string;
    name: string | null;
    email: string;
  } | null;
}

function getTaskStatus(task: CoachTask): { label: string; color: string; icon: React.ReactNode } {
  if (task.completed) {
    return { label: "Completed", color: "bg-green-100 text-green-800 border-green-200", icon: <CheckCircle className="h-4 w-4" /> };
  }
  
  const reminderDate = new Date(task.reminderDate);
  
  if (isPast(reminderDate) && !isToday(reminderDate)) {
    return { label: "Overdue", color: "bg-red-100 text-red-800 border-red-200", icon: <AlertTriangle className="h-4 w-4" /> };
  }
  
  if (isToday(reminderDate)) {
    return { label: "Due Today", color: "bg-amber-100 text-amber-800 border-amber-200", icon: <Clock className="h-4 w-4" /> };
  }
  
  if (isTomorrow(reminderDate)) {
    return { label: "Tomorrow", color: "bg-blue-100 text-blue-800 border-blue-200", icon: <Calendar className="h-4 w-4" /> };
  }
  
  const daysUntil = differenceInDays(reminderDate, new Date());
  return { label: `In ${daysUntil} days`, color: "bg-gray-100 text-gray-800 border-gray-200", icon: <Calendar className="h-4 w-4" /> };
}

export default function CoachTasksAdmin() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showCompleted, setShowCompleted] = useState(false);

  const { data: tasksData, isLoading } = useQuery({
    queryKey: ["/api/admin/coach-tasks"],
    queryFn: async () => {
      const res = await fetch("/api/admin/coach-tasks", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch tasks");
      return res.json();
    },
  });

  const toggleCompleteMutation = useMutation({
    mutationFn: async ({ taskId, completed }: { taskId: string; completed: boolean }) => {
      const res = await fetch(`/api/coach-tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ completed }),
      });
      if (!res.ok) throw new Error("Failed to update task");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/coach-tasks"] });
      toast({
        title: "Task Updated",
        description: "Task status has been changed.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      const res = await fetch(`/api/coach-tasks/${taskId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to delete task");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/coach-tasks"] });
      toast({
        title: "Task Deleted",
        description: "Task has been removed.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const tasks: CoachTask[] = tasksData?.tasks || [];
  
  const pendingTasks = tasks.filter(t => !t.completed);
  const completedTasks = tasks.filter(t => t.completed);
  const overdueTasks = pendingTasks.filter(t => {
    const date = new Date(t.reminderDate);
    return isPast(date) && !isToday(date);
  });
  const dueTodayTasks = pendingTasks.filter(t => isToday(new Date(t.reminderDate)));

  const displayTasks = showCompleted ? completedTasks : pendingTasks;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-amber-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-500 flex items-center justify-center">
                <ListChecks className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="text-2xl font-bold text-amber-900">{pendingTasks.length}</p>
                <p className="text-xs text-amber-700">Pending Tasks</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-red-500 flex items-center justify-center">
                <AlertTriangle className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="text-2xl font-bold text-red-900">{overdueTasks.length}</p>
                <p className="text-xs text-red-700">Overdue</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-blue-200 bg-blue-50">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center">
                <Clock className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="text-2xl font-bold text-blue-900">{dueTodayTasks.length}</p>
                <p className="text-xs text-blue-700">Due Today</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-green-200 bg-green-50">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-green-500 flex items-center justify-center">
                <CheckCircle className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="text-2xl font-bold text-green-900">{completedTasks.length}</p>
                <p className="text-xs text-green-700">Completed</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-amber-600" />
                Coach Follow-up Tasks
              </CardTitle>
              <CardDescription>
                Track reminders and follow-ups for coach outreach
              </CardDescription>
            </div>
            <Tabs value={showCompleted ? "completed" : "pending"}>
              <TabsList>
                <TabsTrigger 
                  value="pending" 
                  onClick={() => setShowCompleted(false)}
                  data-testid="tab-pending-tasks"
                >
                  Pending ({pendingTasks.length})
                </TabsTrigger>
                <TabsTrigger 
                  value="completed" 
                  onClick={() => setShowCompleted(true)}
                  data-testid="tab-completed-tasks"
                >
                  Completed ({completedTasks.length})
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardHeader>
        <CardContent>
          {displayTasks.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <ListChecks className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>{showCompleted ? "No completed tasks yet" : "No pending tasks"}</p>
            </div>
          ) : (
            <div className="space-y-2">
              {displayTasks.map((task) => {
                const status = getTaskStatus(task);
                const isOverdue = status.label === "Overdue";
                
                return (
                  <div
                    key={task.id}
                    className={`flex items-start gap-3 p-4 rounded-lg border transition-colors ${
                      isOverdue ? "bg-red-50 border-red-200" : 
                      task.completed ? "bg-gray-50 border-gray-200 opacity-75" : 
                      "bg-white border-gray-200 hover:bg-gray-50"
                    }`}
                    data-testid={`task-item-${task.id}`}
                  >
                    <Checkbox
                      checked={task.completed}
                      onCheckedChange={(checked) => {
                        toggleCompleteMutation.mutate({
                          taskId: task.id,
                          completed: checked as boolean,
                        });
                      }}
                      className="mt-1"
                      data-testid={`checkbox-task-${task.id}`}
                    />
                    
                    <div className="flex-1 min-w-0">
                      <p className={`font-medium ${task.completed ? "line-through text-gray-500" : "text-gray-900"}`}>
                        {task.taskText}
                      </p>
                      
                      <div className="flex flex-wrap items-center gap-2 mt-2">
                        {task.coach && (
                          <Badge variant="outline" className="text-xs">
                            Coach {task.coach.firstName} {task.coach.lastName}
                            {task.coach.schoolName && ` - ${task.coach.schoolName}`}
                          </Badge>
                        )}
                        
                        {task.user && (
                          <Badge variant="outline" className="text-xs bg-purple-50">
                            <User className="h-3 w-3 mr-1" />
                            {task.user.name || task.user.email}
                          </Badge>
                        )}
                        
                        <Badge className={`text-xs ${status.color}`}>
                          {status.icon}
                          <span className="ml-1">{status.label}</span>
                        </Badge>
                        
                        <span className="text-xs text-muted-foreground">
                          Due: {format(new Date(task.reminderDate), "MMM d, yyyy")}
                        </span>
                      </div>
                    </div>
                    
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteTaskMutation.mutate(task.id)}
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                      data-testid={`button-delete-task-${task.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
