type DetectedText = { rawValue: string; boundingBox: DOMRectReadOnly };
type Detector = { detect: (frame: HTMLCanvasElement) => Promise<DetectedText[]> };

export function createReader() {
  const { TextDetector } = window as Window & { TextDetector?: new () => Detector };
  if (!TextDetector) return;
  const detector = new TextDetector();
  return async (canvas: HTMLCanvasElement) => {
    const blocks = await detector.detect(canvas);
    return blocks.sort((a, b) => {
      const height = Math.min(a.boundingBox.height, b.boundingBox.height);
      const delta = a.boundingBox.y - b.boundingBox.y;
      return Math.abs(delta) < height / 2 ? a.boundingBox.x - b.boundingBox.x : delta;
    }).map(block => block.rawValue).join('\n');
  };
}
