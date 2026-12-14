CREATE VIRTUAL TABLE "LectureSearch" USING fts5(
    title, topics, channel, courses, description,
    tokenize='unicode61 remove_diacritics 0 categories ''L* N* M*'''
);

CREATE VIEW "Classification" AS
SELECT v.id AS videoId, COALESCE(vc.subjectId, pc.subjectId) AS subjectId,
 CASE WHEN vc.videoId IS NULL THEN pc.subcategoryId ELSE vc.subcategoryId END AS subcategoryId,
 p.id AS playlistId
FROM Video v
LEFT JOIN VideoCategory vc ON vc.videoId=v.id
LEFT JOIN PlaylistVideo pv ON pv.videoId=v.id
LEFT JOIN Playlist p ON p.id=pv.playlistId AND p.enabled=1 AND p.language=v.language
LEFT JOIN PlaylistCategory pc ON pc.playlistId=p.id
WHERE v.available=1 AND v.embeddable=1 AND (v.standalone=1 OR p.id IS NOT NULL OR
 (vc.videoId IS NOT NULL AND EXISTS (SELECT 1 FROM PlaylistVideo x JOIN Playlist y ON y.id=x.playlistId WHERE x.videoId=v.id AND y.enabled=1)))
 AND COALESCE(vc.subjectId,pc.subjectId) IS NOT NULL;
