import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bug, MessageSquare, Calendar, Eye } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface ScanResultCardProps {
    scan: {
        id: string;
        disease_name: string;
        disease_type: string;
        severity_level: string | null;
        confidence_score: number | null;
        plant_name: string | null;
        image_url: string | null;
        created_at: string;
        symptoms_detected: string[] | null;
    };
}

export function ScanResultCard({ scan }: ScanResultCardProps) {
    const navigate = useNavigate();

    const severityColors: Record<string, string> = {
        mild: "bg-yellow-100 text-yellow-700 border-yellow-200",
        moderate: "bg-orange-100 text-orange-700 border-orange-200",
        severe: "bg-red-100 text-red-700 border-red-200",
    };

    const formatDate = (dateStr: string) => {
        try {
            return new Date(dateStr).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
            });
        } catch {
            return "Unknown";
        }
    };

    const handleAskAI = () => {
        if (scan.id) {
            navigate(`/chat?scanId=${scan.id}`);
        }
    };

    const canAskAI = Boolean(scan.id);

    return (
        <Card className="p-4 hover:shadow-md transition-shadow bg-white border-gray-200">
            <div className="flex gap-3">
                {/* Image thumbnail */}
                <div className="w-16 h-16 rounded-lg overflow-hidden flex-shrink-0 bg-gray-100 border">
                    {scan.image_url ? (
                        <img
                            src={scan.image_url}
                            alt="Scan"
                            className="w-full h-full object-cover"
                        />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center">
                            <Bug className="w-6 h-6 text-gray-400" />
                        </div>
                    )}
                </div>

                {/* Scan info */}
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-semibold text-gray-900 truncate">
                            {scan.disease_name}
                        </h4>
                        {scan.severity_level && (
                            <Badge
                                variant="outline"
                                className={`text-xs ${severityColors[scan.severity_level] || severityColors.moderate}`}
                            >
                                {scan.severity_level}
                            </Badge>
                        )}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-muted-foreground mb-2">
                        {scan.plant_name && (
                            <span className="flex items-center gap-1">
                                🌱 {scan.plant_name}
                            </span>
                        )}
                        {scan.confidence_score !== null && (
                            <span>{scan.confidence_score}% confident</span>
                        )}
                        <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {formatDate(scan.created_at)}
                        </span>
                    </div>

                    {/* Action buttons */}
                    <div className="flex gap-2">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    size="sm"
                                    variant="default"
                                    onClick={handleAskAI}
                                    disabled={!canAskAI}
                                    className="bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white"
                                >
                                    <MessageSquare className="w-3.5 h-3.5 mr-1" />
                                    Ask AI about this scan
                                </Button>
                            </TooltipTrigger>
                            {!canAskAI && (
                                <TooltipContent>
                                    <p>Save scan to enable chat</p>
                                </TooltipContent>
                            )}
                        </Tooltip>
                    </div>
                </div>
            </div>
        </Card>
    );
}
