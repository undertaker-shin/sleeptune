import { Track } from './types';

export const PLAYLIST: Track[] = [
  {
    id: '1',
    title: 'Melody One',
    artist: 'SoundHelix',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    coverUrl: 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&q=80&w=400',
    lyrics: [
      { time: 0, text: "(Nhạc dạo)" },
      { time: 5, text: "Trong không gian yên tĩnh này..." },
      { time: 10, text: "Hãy để tâm trí bạn được nghỉ ngơi" },
      { time: 15, text: "Mọi muộn phiền rồi sẽ qua" },
      { time: 25, text: "Chỉ còn lại những giai điệu êm ái" },
      { time: 35, text: "Hãy tập trung vào hơi thở" },
      { time: 48, text: "(Nhạc nền êm dịu)" },
      { time: 60, text: "Giấc ngủ đang đến gần" },
      { time: 80, text: "Thả lỏng toàn bộ cơ thể" },
      { time: 100, text: "Và chìm vào giấc mơ đẹp" },
    ]
  },
  {
    id: '2',
    title: 'Ambient Two',
    artist: 'SoundHelix',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
    coverUrl: 'https://images.unsplash.com/photo-1493225457124-a1a2a43bb206?auto=format&fit=crop&q=80&w=400',
    lyrics: [
      { time: 0, text: "(Âm thanh tĩnh lặng)" },
      { time: 8, text: "Nhắm mắt lại" },
      { time: 12, text: "Hít một hơi thật sâu" },
      { time: 18, text: "Lắng nghe nhịp tim của bạn" },
      { time: 28, text: "Thế giới này đang chìm vào giấc ngủ" },
      { time: 45, text: "(Trôi nhẹ nhàng)" },
    ]
  },
  {
    id: '3',
    title: 'Rhythm Three',
    artist: 'SoundHelix',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
    coverUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&q=80&w=400',
  },
  {
    id: '4',
    title: 'Dream Four',
    artist: 'SoundHelix',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3',
    coverUrl: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&q=80&w=400',
  },
  {
    id: '5',
    title: 'Echo Five',
    artist: 'SoundHelix',
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3',
    coverUrl: 'https://images.unsplash.com/photo-1507838153406-b53af1bc49cb?auto=format&fit=crop&q=80&w=400',
  }
];
