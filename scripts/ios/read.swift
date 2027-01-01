// swiftc -O read.swift -o read && ./read <picture>: prints the words in a picture.
import Foundation
import Vision

let request = VNRecognizeTextRequest()
request.recognitionLanguages = ["en-US", "de-DE"]
try VNImageRequestHandler(url: URL(fileURLWithPath: CommandLine.arguments[1])).perform([request])
for line in request.results ?? [] {
  if let best = line.topCandidates(1).first { print(best.string) }
}
