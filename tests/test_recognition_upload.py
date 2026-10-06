import unittest

from routes.recognition import parse_upload

JPEG = b"\xff\xd8\xff\xe0fake-jpeg-bytes\xff\xd9"


def multipart(parts):
    boundary = "xBOUNDARYx"
    body = b""
    for headers, data in parts:
        body += ("--" + boundary + "\r\n").encode() + headers.encode() + b"\r\n\r\n" + data + b"\r\n"
    body += ("--" + boundary + "--\r\n").encode()
    return body, "multipart/form-data; boundary=" + boundary


class ParseUploadTest(unittest.TestCase):
    def test_browser_form(self):
        body, ctype = multipart([
            ('Content-Disposition: form-data; name="image"; filename="frame.jpg"\r\n'
             "Content-Type: image/jpeg", JPEG),
            ('Content-Disposition: form-data; name="language"', b"ms"),
        ])
        self.assertEqual(parse_upload(body, ctype), (JPEG, "ms"))

    def test_okhttp_style_name_is_last_token_with_extra_part_headers(self):
        body, ctype = multipart([
            ('Content-Disposition: form-data; name="image"; filename="sign_capture.jpg"\r\n'
             "Content-Type: image/jpeg\r\nContent-Length: %d" % len(JPEG), JPEG),
            ('Content-Disposition: form-data; name="language"\r\n'
             "Content-Transfer-Encoding: binary\r\nContent-Type: text/plain; charset=utf-8\r\n"
             "Content-Length: 2", b"ms"),
        ])
        self.assertEqual(parse_upload(body, ctype), (JPEG, "ms"))

    def test_missing_language_defaults_to_english(self):
        body, ctype = multipart([
            ('Content-Disposition: form-data; name="image"; filename="a.jpg"', JPEG),
        ])
        self.assertEqual(parse_upload(body, ctype), (JPEG, "en"))

    def test_raw_image_body(self):
        self.assertEqual(parse_upload(JPEG, "image/jpeg"), (JPEG, "en"))


if __name__ == "__main__":
    unittest.main()
