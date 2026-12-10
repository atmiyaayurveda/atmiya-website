// The photo's subject as a mask (white = subject) at the photo's own size, with macOS Vision: no download, about a second.
//   swift cutout.swift photo.jpg photo-mask.png
// Works on people, animals and objects; finds nothing in a landscape, a wave or smoke (then see references/assets.md).
import Vision
import CoreImage
import AppKit

let args = CommandLine.arguments
guard args.count >= 3 else { print("usage: swift cutout.swift photo.jpg mask.png"); exit(2) }
let input = URL(fileURLWithPath: args[1]), output = URL(fileURLWithPath: args[2])
let handler = VNImageRequestHandler(url: input)
let request = VNGenerateForegroundInstanceMaskRequest()
try handler.perform([request])
guard let result = request.results?.first else { print("no subject found"); exit(1) }
let buffer = try result.generateScaledMaskForImage(forInstances: result.allInstances, from: handler)
let image = CIImage(cvPixelBuffer: buffer)
let cg = CIContext().createCGImage(image, from: image.extent)!
try NSBitmapImageRep(cgImage: cg).representation(using: .png, properties: [:])!.write(to: output)
print("mask", cg.width, "x", cg.height)
