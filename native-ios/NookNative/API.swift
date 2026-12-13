import Foundation

struct NookAPI {
    let base: URL
    private static let transport=URLSession(configuration:.ephemeral,delegate:NoRedirect(),delegateQueue:nil)
    private final class NoRedirect:NSObject,URLSessionTaskDelegate {
        func urlSession(_ session:URLSession,task:URLSessionTask,willPerformHTTPRedirection response:HTTPURLResponse,newRequest request:URLRequest,completionHandler:@escaping (URLRequest?)->Void){completionHandler(nil)}
    }
    enum Failure: LocalizedError {
        case invalidServer, invalidResponse, server(Int, String)
        var errorDescription: String? {
            switch self {
            case .invalidServer: return "Enter the HTTPS address of your private Nook server."
            case .invalidResponse: return "The server did not return valid Nook data."
            case .server(let code, let message): return "\(message) (HTTP \(code))"
            }
        }
    }

    static func server(_ value: String) throws -> URL {
        guard let c = URLComponents(string: value.trimmingCharacters(in: .whitespacesAndNewlines)),
              c.scheme?.lowercased() == "https", let host = c.host, !host.isEmpty,
              c.user == nil, c.password == nil, c.query == nil, c.fragment == nil,
              c.path.isEmpty || c.path == "/", let url = c.url else { throw Failure.invalidServer }
        return url
    }

    func request(_ path: String, method: String = "GET", body: Data? = nil, contentType: String = "application/json", headers: [String:String] = [:]) async throws -> Data {
        guard let url = URL(string: path, relativeTo: base)?.absoluteURL, url.host == base.host,
              url.scheme == base.scheme, url.port == base.port else { throw Failure.invalidServer }
        var req = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 90)
        req.httpMethod = method
        req.httpBody = body
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        if body != nil { req.setValue(contentType, forHTTPHeaderField: "Content-Type") }
        for (key,value) in headers { req.setValue(value,forHTTPHeaderField:key) }
        let (data, response) = try await Self.transport.data(for: req)
        guard let http = response as? HTTPURLResponse else { throw Failure.invalidResponse }
        guard (200..<300).contains(http.statusCode) else {
            let message = (try? JSONDecoder().decode(ServerMessage.self, from: data).message) ?? "Request failed"
            throw Failure.server(http.statusCode, message)
        }
        return data
    }
    func get<T: Decodable>(_ path: String, as type: T.Type = T.self) async throws -> T {
        try JSONDecoder().decode(T.self, from: await request(path))
    }
    func send<T: Decodable, B: Encodable>(_ path: String, method: String = "POST", body: B, as type: T.Type = T.self) async throws -> T {
        try JSONDecoder().decode(T.self, from: await request(path, method: method, body: JSONEncoder().encode(body)))
    }
    func scan(_ jpeg: Data) async throws -> ReceiptScan {
        let boundary = UUID().uuidString
        var data = Data("--\(boundary)\r\nContent-Disposition: form-data; name=\"receipt\"; filename=\"receipt.jpg\"\r\nContent-Type: image/jpeg\r\n\r\n".utf8)
        data.append(jpeg)
        data.append(Data("\r\n--\(boundary)--\r\n".utf8))
        return try JSONDecoder().decode(ReceiptScan.self, from: await request("/api/pantry/receipt/scan", method: "POST", body: data, contentType: "multipart/form-data; boundary=\(boundary)"))
    }
    private struct ServerMessage: Decodable { let message: String }
}
enum NookDate {
    static func day(_ date: Date = .now) -> String {
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX")
        f.calendar = Calendar(identifier: .gregorian); f.dateFormat = "yyyy-MM-dd"
        return f.string(from: date)
    }
    static func date(_ string: String) -> Date? {
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX")
        f.calendar = Calendar(identifier: .gregorian); f.dateFormat = "yyyy-MM-dd"
        return f.date(from: string)
    }
    static func days(_ from: String, _ to: String) -> Int {
        guard let a = date(from), let b = date(to) else { return 0 }
        return Calendar.current.dateComponents([.day], from: a, to: b).day ?? 0
    }
}
