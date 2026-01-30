import { useState, useCallback, useRef } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import {
    Upload,
    Camera,
    Loader2,
    AlertCircle,
    CheckCircle2,
    Bug,
    Lightbulb,
    Clock,
    Leaf,
} from 'lucide-react';
import {
    DiseaseResult,
    DiseaseError,
    validateImageFile,
} from '@/types/disease-detection';

export function DiseaseDetector() {
    const { toast } = useToast();
    const { user, profile } = useAuth();
    const fileInputRef = useRef<HTMLInputElement>(null);

    // State
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [result, setResult] = useState<DiseaseResult | null>(null);
    const [error, setError] = useState<string | null>(null);

    // Handle file selection
    const handleFileSelect = useCallback((file: File) => {
        const validation = validateImageFile(file);
        if (!validation.valid) {
            setError(validation.error || 'Invalid file');
            return;
        }

        setSelectedFile(file);
        setError(null);
        setResult(null);

        // Create preview URL
        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
    }, []);

    // Handle drag and drop
    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        const file = e.dataTransfer.files[0];
        if (file) handleFileSelect(file);
    }, [handleFileSelect]);

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
    };

    // Handle file input change
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) handleFileSelect(file);
    };

    // Clear selection
    const clearSelection = () => {
        setSelectedFile(null);
        setPreviewUrl(null);
        setResult(null);
        setError(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    // Analyze image
    const analyzeImage = async () => {
        if (!selectedFile) return;

        setIsAnalyzing(true);
        setError(null);

        try {
            const formData = new FormData();
            formData.append('image', selectedFile);
            if (profile?.district && profile?.state) {
                formData.append('location', `${profile.district}, ${profile.state}`);
            }
            if (user?.id) formData.append('userId', user.id);
            formData.append('language', profile?.preferred_language || 'en');
            
            // Add Gemini API key from user profile
            const geminiApiKey = profile?.gemini_api_key || localStorage.getItem("geminiApiKey") || "";
            if (geminiApiKey) {
                formData.append('apiKey', geminiApiKey);
            }
            
            // Add model preference
            const selectedModel = localStorage.getItem("selectedModel") || "gemini-2.0-flash-exp";
            formData.append('model', selectedModel);

            const { data, error: invokeError } = await supabase.functions.invoke('disease-detect', {
                body: formData,
            });

            if (invokeError) {
                console.error('Edge Function Error:', invokeError);
                throw new Error(invokeError.message || 'Failed to connect to AI service');
            }

            if (data?.error) {
                const err = data as DiseaseError;
                throw new Error(err.error.message);
            }

            const diseaseResult = data as DiseaseResult;
            setResult(diseaseResult);

            toast({
                title: '✅ Analysis Complete',
                description: `Detected: ${diseaseResult.diseaseName}`,
            });

        } catch (err) {
            console.error('Analysis error:', err);
            const message = err instanceof Error ? err.message : 'Failed to analyze image. Please check your Supabase Edge Function configuration.';
            setError(message);
            toast({
                title: 'Analysis Failed',
                description: message,
                variant: 'destructive',
            });
        } finally {
            setIsAnalyzing(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-green-50 py-8">
            <div className="container mx-auto px-4 max-w-6xl">
                {/* Header */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 mb-4 shadow-lg">
                        <Leaf className="w-8 h-8 text-white" />
                    </div>
                    <h1 className="text-4xl font-bold text-gray-900 mb-2">Plant Disease Detector</h1>
                    <p className="text-gray-600 text-lg">
                        Upload an image of your plant to detect diseases and get expert treatment recommendations
                    </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Main Upload/Results Area - Takes up 2 columns */}
                    <div className="lg:col-span-2">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Upload Section */}
                            <Card className="p-6 bg-white">
                                <div className="mb-4">
                                    <div className="flex items-center gap-2 mb-2">
                                        <Camera className="w-5 h-5 text-emerald-600" />
                                        <h2 className="text-lg font-semibold">Upload Plant Image</h2>
                                    </div>
                                    <p className="text-sm text-gray-500">
                                        Take a clear photo of the affected plant parts
                                    </p>
                                </div>

                                {!previewUrl ? (
                                    <div
                                        className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center hover:border-emerald-400 transition-all cursor-pointer bg-gray-50 hover:bg-emerald-50/50"
                                        onDrop={handleDrop}
                                        onDragOver={handleDragOver}
                                        onClick={() => fileInputRef.current?.click()}
                                    >
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            className="hidden"
                                            onChange={handleInputChange}
                                        />
                                        <div className="flex flex-col items-center gap-3">
                                            <div className="w-12 h-12 rounded-full bg-white border-2 border-gray-200 flex items-center justify-center">
                                                <Upload className="w-6 h-6 text-gray-400" />
                                            </div>
                                            <div>
                                                <p className="font-medium text-gray-700">
                                                    Click to upload or drag and drop
                                                </p>
                                                <p className="text-xs text-gray-500 mt-1">
                                                    PNG, JPG, JPEG up to 10MB
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {/* Image Preview */}
                                        <div className="relative rounded-xl overflow-hidden border-2 border-gray-200">
                                            <img
                                                src={previewUrl}
                                                alt="Plant to analyze"
                                                className="w-full h-64 object-cover"
                                            />
                                        </div>

                                        {/* Analyze Button */}
                                        <Button
                                            className="w-full bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white shadow-lg"
                                            size="lg"
                                            onClick={analyzeImage}
                                            disabled={isAnalyzing}
                                        >
                                            {isAnalyzing ? (
                                                <>
                                                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                                                    Analyzing Plant...
                                                </>
                                            ) : (
                                                <>
                                                    <Bug className="w-5 h-5 mr-2" />
                                                    Analyze Plant
                                                </>
                                            )}
                                        </Button>

                                        {!result && (
                                            <Button
                                                variant="outline"
                                                className="w-full"
                                                onClick={clearSelection}
                                            >
                                                Upload Different Image
                                            </Button>
                                        )}
                                    </div>
                                )}

                                {/* Error State */}
                                {error && (
                                    <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                                        <div className="flex items-start gap-3">
                                            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                                            <div className="flex-1">
                                                <p className="font-medium text-red-800 text-sm">
                                                    Failed to send a request to the Edge Function
                                                </p>
                                                <p className="text-xs text-red-600 mt-1">{error}</p>
                                                <div className="flex gap-2 mt-3">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={analyzeImage}
                                                        disabled={isAnalyzing}
                                                        className="text-red-700 border-red-200 hover:bg-red-50"
                                                    >
                                                        Retry
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={clearSelection}
                                                        className="text-red-700"
                                                    >
                                                        Upload Different Image
                                                    </Button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </Card>

                            {/* Results Section */}
                            <Card className="p-6 bg-white">
                                <div className="mb-4">
                                    <div className="flex items-center gap-2 mb-2">
                                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                                        <h2 className="text-lg font-semibold">Analysis Results</h2>
                                    </div>
                                    <p className="text-sm text-gray-500">
                                        Disease identification and treatment recommendations
                                    </p>
                                </div>

                                {!result ? (
                                    <div className="flex flex-col items-center justify-center h-64 text-center">
                                        <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-4">
                                            <Leaf className="w-8 h-8 text-gray-400" />
                                        </div>
                                        <p className="text-gray-500">
                                            Upload and analyze a plant image to see results
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {/* Disease Name */}
                                        <div>
                                            <h3 className="text-xl font-bold text-gray-900 mb-2">
                                                {result.diseaseName}
                                            </h3>
                                            <div className="flex items-center gap-3">
                                                <Badge
                                                    variant="outline"
                                                    className={
                                                        result.severityLabel === 'High'
                                                            ? 'bg-red-100 text-red-700 border-red-200'
                                                            : result.severityLabel === 'Medium'
                                                                ? 'bg-yellow-100 text-yellow-700 border-yellow-200'
                                                                : 'bg-green-100 text-green-700 border-green-200'
                                                    }
                                                >
                                                    {result.severityLabel} Severity
                                                </Badge>
                                                <span className="text-sm text-gray-600">
                                                    {Math.round(result.confidence * 100)}% Confidence
                                                </span>
                                            </div>
                                        </div>

                                        {/* Confidence Progress */}
                                        <div>
                                            <div className="flex justify-between text-sm mb-1">
                                                <span className="text-gray-600">Confidence Level</span>
                                                <span className="font-medium text-gray-900">
                                                    {Math.round(result.confidence * 100)}%
                                                </span>
                                            </div>
                                            <Progress value={result.confidence * 100} className="h-2" />
                                        </div>

                                        {/* Severity Score */}
                                        <div>
                                            <div className="flex justify-between text-sm mb-1">
                                                <span className="text-gray-600">Severity Score</span>
                                                <span className="font-medium text-gray-900">
                                                    {result.severityScore}/100
                                                </span>
                                            </div>
                                            <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                                                <div
                                                    className={`h-full transition-all ${result.severityScore <= 33
                                                        ? 'bg-green-500'
                                                        : result.severityScore <= 66
                                                            ? 'bg-yellow-500'
                                                            : 'bg-red-500'
                                                        }`}
                                                    style={{ width: `${result.severityScore}%` }}
                                                />
                                            </div>
                                        </div>

                                        {/* Quick Actions */}
                                        <div className="pt-2 space-y-2">
                                            <h4 className="font-medium text-sm text-gray-700 flex items-center gap-2">
                                                <Lightbulb className="w-4 h-4 text-yellow-500" />
                                                Immediate Actions
                                            </h4>
                                            <ul className="space-y-1 text-sm text-gray-600">
                                                {result.immediateActions.slice(0, 3).map((action, i) => (
                                                    <li key={i} className="flex items-start gap-2">
                                                        <span className="w-1 h-1 rounded-full bg-emerald-500 mt-2 flex-shrink-0" />
                                                        {action}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>

                                        {/* Rescan Info */}
                                        <div className="flex items-center gap-2 p-3 bg-blue-50 rounded-lg text-sm">
                                            <Clock className="w-4 h-4 text-blue-600 flex-shrink-0" />
                                            <span className="text-blue-800">
                                                Rescan in <strong>{result.rescanInDays} days</strong>
                                            </span>
                                        </div>

                                        <Button
                                            className="w-full bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700"
                                            onClick={clearSelection}
                                        >
                                            New Scan
                                        </Button>
                                    </div>
                                )}
                            </Card>
                        </div>
                    </div>

                    {/* Tips Sidebar */}
                    <div>
                        <Card className="p-6 bg-white sticky top-4">
                            <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
                                <Lightbulb className="w-5 h-5 text-yellow-500" />
                                Tips for Better Results
                            </h3>
                            <ul className="space-y-3 text-sm text-gray-600">
                                <li className="flex items-start gap-3">
                                    <Camera className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                                    <div>
                                        <p className="font-medium text-gray-900">Clear Photos</p>
                                        <p className="text-gray-500">Take well-lit, focused images</p>
                                    </div>
                                </li>
                                <li className="flex items-start gap-3">
                                    <Bug className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                                    <div>
                                        <p className="font-medium text-gray-900">Show Affected Areas</p>
                                        <p className="text-gray-500">Focus on diseased parts</p>
                                    </div>
                                </li>
                                <li className="flex items-start gap-3">
                                    <Upload className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                                    <div>
                                        <p className="font-medium text-gray-900">Multiple Angles</p>
                                        <p className="text-gray-500">Try different perspectives</p>
                                    </div>
                                </li>
                            </ul>
                        </Card>
                    </div>
                </div>
            </div>
        </div>
    );
}
