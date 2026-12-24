/* Reads the words in a picture, on this Mac and nowhere else, with the reader macOS already has.
   In: how many bytes, then the picture, again and again. Out: a line for each, with its size and every word: across, down, wide, tall, in ten-thousandths, and what it says. */
import CoreText
import Foundation
import ImageIO
import Vision

typealias Row = (x: Double, y: Double, w: Double, h: Double, t: String)
struct Page { var rows: [Row] = []; var score = 0.0; var tall = 0.0 }
let most = 4000 /* pixels */

/* The right way up as the camera saw it, no bigger than it needs to be, and a small one made bigger, because it reads numbers better that way. */
func picture(_ data: Data) -> CGImage? {
  guard let s = CGImageSourceCreateWithData(data as CFData, nil), let im = CGImageSourceCreateThumbnailAtIndex(s, 0, [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: most, kCGImageSourceShouldCacheImmediately: true] as CFDictionary) else { return nil }
  let up = min(2, max(1, 2400 / Double(max(im.width, im.height)))), W = Int(Double(im.width) * up), H = Int(Double(im.height) * up)
  /* See-through parts are paper. */
  guard W > 2, H > 2, let c = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return nil }
  let all = CGRect(x: 0, y: 0, width: W, height: H); c.interpolationQuality = .high; c.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1)); c.fill(all); c.draw(im, in: all); return c.makeImage()
}

/* `turn` is how far round the page is lying. What comes back is always measured on the picture as it is. */
func read(_ im: CGImage, _ turn: CGImagePropertyOrientation) throws -> Page {
  let q = VNRecognizeTextRequest(); q.recognitionLevel = .accurate; q.usesLanguageCorrection = true; q.automaticallyDetectsLanguage = true
  try VNImageRequestHandler(cgImage: im, orientation: turn).perform([q]); var p = Page(), letters = 0.0
  for o in q.results ?? [] {
    guard let c = o.topCandidates(1).first, c.confidence >= 0.3 else { continue }; let s = c.string, n = Double(s.count); letters += n; p.score += n * Double(c.confidence)
    if o.boundingBox.height * Double(turn.rawValue > 4 ? im.width : im.height) > o.boundingBox.width * Double(turn.rawValue > 4 ? im.height : im.width) * 1.2 && n > 2 { p.tall += n }
    var words: [Range<String.Index>] = []; s.enumerateSubstrings(in: s.startIndex..., options: [.byWords, .substringNotRequired]) { _, r, _, _ in words.append(r) }
    /* What is between two words goes with the first, so nothing written is left out. A full stop is part of how wide it is, a space is not. */
    if words.isEmpty { words = [s.startIndex..<s.endIndex] }
    for (i, r) in words.enumerated() {
      let from = i == 0 ? s.startIndex : r.lowerBound, to = i + 1 < words.count ? words[i + 1].lowerBound : s.endIndex; var end = to; while end > r.upperBound && s[s.index(before: end)].isWhitespace { end = s.index(before: end) }
      let b = (try? c.boundingBox(for: from..<end))?.boundingBox ?? o.boundingBox
      p.rows.append(turned(b, turn, String(s[from..<to]) + (i + 1 == words.count ? "\n" : "")))
    }
  }
  p.tall = letters > 0 ? p.tall / letters : 0; return p
}
func turned(_ b: CGRect, _ turn: CGImagePropertyOrientation, _ t: String) -> Row {
  let x = b.minX, y = 1 - b.maxY, w = b.width, h = b.height
  switch turn { case .right: return (y, 1 - x - w, h, w, t); case .left: return (1 - y - h, x, h, w, t); case .down: return (1 - x - w, 1 - y - h, w, h, t); default: return (x, y, w, h, t) }
}

/* Scanned on its side or upside down, it is read the way that makes most sense. */
func whichever(_ im: CGImage) throws -> Page {
  var best = try read(im, .up); let n = best.rows.reduce(0) { $0 + $1.t.count }, loud = CommandLine.arguments.contains("-v")
  if loud { FileHandle.standardError.write(Data("up \(best.score) of \(n) tall \(best.tall)\n".utf8)) }
  if n > 0 && (best.tall > 0.5 || best.score / Double(n) < 0.6) { for t in [CGImagePropertyOrientation.right, .left, .down] { let p = try read(im, t); if loud { FileHandle.standardError.write(Data("\(t.rawValue) \(p.score) tall \(p.tall)\n".utf8)) }; if p.tall < 0.5 && (p.score > best.score || best.tall > 0.5) { best = p } } }
  return best
}
func answer(_ data: Data) -> [String: Any] {
  guard good else { return ["error": "Not reading properly"] }
  guard let im = picture(data) else { return ["error": "Not a picture"] }
  do {
    let best = try whichever(im), k = { (v: Double) in Int((min(1, max(0, v)) * 10000).rounded()) }
    return ["w": im.width, "h": im.height, "said": best.rows.map { [k($0.x), k($0.y), k($0.w), k($0.h), $0.t] as [Any] }]
  } catch { return ["error": error.localizedDescription] }
}
/* The first time, macOS makes this program a reader of its own and keeps it. Now and then that comes out wrong, and stays wrong: lines of one length, about 70 to 82 letters when it was seen, go missing without a word. That is most of a letter.
   So before anything else it reads lines it knows, of every length. If any are missing, it throws that reader away and starts again. If that doesn't help it reads nothing, which can be tried again, rather than half of it, which would look finished. */
let known = "The boiler was serviced in September and the certificate is in the blue folder by the door of the kitchen"
func reads() -> Bool {
  let font = CTFontCreateWithName("Helvetica" as CFString, 30, nil), words = { (t: String) in t.lowercased().split { !$0.isLetter } }
  for (long, many) in [(12, 1), (28, 1), (43, 1), (55, 1), (64, 1), (70, 1), (76, 1), (82, 1), (91, 1), (103, 1), (76, 6), (43, 6)] {
    guard let c = CGContext(data: nil, width: 1700, height: 1000, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return false }
    c.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1)); c.fill(CGRect(x: 0, y: 0, width: 1700, height: 1000)); let line = NSAttributedString(string: String(known.prefix(long)), attributes: [kCTFontAttributeName as NSAttributedString.Key: font])
    for i in 0..<many { c.textPosition = CGPoint(x: 60, y: 900 - Double(i) * 102); CTLineDraw(CTLineCreateWithAttributedString(line), c) }
    guard let im = c.makeImage(), let p = try? read(im, .up) else { return false }
    if Double(words(p.rows.map { $0.t }.joined(separator: " ")).count) < 0.9 * Double(words(line.string).count * many) { return false }
  }
  return true
}
/* One at a time, because two getting ready together is when it was seen to go wrong. */
func ready() -> Bool {
  let name = ProcessInfo.processInfo.processName, fm = FileManager.default; guard let home = fm.urls(for: .cachesDirectory, in: .userDomainMask).first?.appendingPathComponent(name) else { return reads() }
  try? fm.createDirectory(at: home, withIntermediateDirectories: true); let lock = open(home.appendingPathComponent("lock").path, O_CREAT | O_RDWR | O_CLOEXEC, 0o600); if lock >= 0 { flock(lock, LOCK_EX) }
  defer { if lock >= 0 { flock(lock, LOCK_UN); close(lock) } }
  if reads() { return true }; let args = CommandLine.arguments, n = args.filter { $0 == "-again" }.count; if args.contains("-v") { FileHandle.standardError.write(Data("reads badly, \(n)\n".utf8)) }
  guard n < 2, let me = Bundle.main.executablePath else { return false }; try? fm.removeItem(at: home.appendingPathComponent("com.apple.e5rt.e5bundlecache"))
  /* It is only picked up afresh by a program that has just started. Nothing has been taken from the line yet, so this one carries on where it was. */
  var a: [UnsafeMutablePointer<CChar>?] = (args + ["-again"]).map { strdup($0) } + [nil]; execv(me, &a); return false
}

let input = FileHandle.standardInput, good = ready()
func take(_ n: Int) -> Data? { var d = Data(); while d.count < n { guard let m = try? input.read(upToCount: n - d.count), !m.isEmpty else { return nil }; d.append(m) }; return d }
while let head = take(4) {
  let n = head.reduce(0) { $0 << 8 | Int($1) }; guard n > 0, n < 400_000_000, let data = take(n) else { break }
  autoreleasepool { let r = (try? JSONSerialization.data(withJSONObject: answer(data))) ?? Data("{\"error\":\"\"}".utf8); FileHandle.standardOutput.write(r + Data("\n".utf8)) }
}
