import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Bug, MapPin, Calendar, Cloud, Thermometer, X } from "lucide-react";
import { ScanContext } from "@/types/scan-chat";
import { Button } from "@/components/ui/button";

interface ScanContextCardProps {
    scan: ScanContext;
    onClose?: () => void;
}

export function ScanContextCard({ scan, onClose }: ScanContextCardProps) {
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
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
            });
        } catch {
            return "Unknown date";
        }
    };

    return (
        <Card className="bg-gradient-to-r from-emerald-50 via-green-50 to-teal-50 border-emerald-200 p-4 mb-4 shadow-sm">
            <div className="flex items-start gap-3">
                {/* Image thumbnail */}
                {scan.imageUrl && (
                    <div className="w-16 h-16 rounded-lg overflow-hidden flex-shrink-0 border border-emerald-200">
                        <img
                            src={scan.imageUrl}
                            alt="Scan"
                            className="w-full h-full object-cover"
                        />
                    </div>
                )}

                {/* Scan info */}
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                        <Bug className="w-4 h-4 text-emerald-600" />
                        <h4 className="font-semibold text-emerald-800 truncate">
                            {scan.diseaseName}
                        </h4>
                        {scan.severity && (
                            <Badge
                                variant="outline"
                                className={severityColors[scan.severity] || severityColors.moderate}
                            >
                                {scan.severity.charAt(0).toUpperCase() + scan.severity.slice(1)}
                            </Badge>
                        )}
                        {scan.confidence !== null && (
                            <Badge variant="secondary" className="text-xs">
                                {scan.confidence}% confident
                            </Badge>
                        )}
                    </div>

                    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                        {scan.crop && (
                            <span className="flex items-center gap-1">
                                🌱 {scan.crop}
                            </span>
                        )}
                        {scan.location && (
                            <span className="flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                {scan.location}
                            </span>
                        )}
                        <span className="flex items-center gap-1">
                            <Cloud className="w-3 h-3" />
                            {scan.weather}
                        </span>
                        <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {formatDate(scan.timestamp)}
                        </span>
                    </div>

                    {scan.symptoms && scan.symptoms.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                            {scan.symptoms.slice(0, 3).map((symptom, idx) => (
                                <Badge key={idx} variant="outline" className="text-xs bg-white">
                                    {symptom}
                                </Badge>
                            ))}
                            {scan.symptoms.length > 3 && (
                                <Badge variant="outline" className="text-xs bg-white">
                                    +{scan.symptoms.length - 3} more
                                </Badge>
                            )}
                        </div>
                    )}
                </div>

                {/* Close button */}
                {onClose && (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 flex-shrink-0"
                        onClick={onClose}
                    >
                        <X className="w-4 h-4" />
                    </Button>
                )}
            </div>

            <p className="text-xs text-emerald-600 mt-2 font-medium">
                📋 Scan context will be included in your chat with the AI assistant
            </p>
        </Card>
    );
}
